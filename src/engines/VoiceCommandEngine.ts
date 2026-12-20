// ============================================================
// TriNetra — Hybrid Voice Command Engine
// ============================================================
// Blind-first Push-to-Talk voice command capture with:
// 1. Instant mic activation inside user gesture (no blocking TTS delay!)
// 2. Crisp rising chime + haptic confirmation (never transcribes own TTS)
// 3. Adaptive RMS Voice Activity Detection + "Tap again to finish" support
// 4. Immediate mic teardown so Bluetooth returns to stereo A2DP sonar
// 5. Dual-path STT: Sarvam AI Saaras v4 -> Browser SpeechRecognition fallback

import { SarvamClient } from './SarvamClient';
import { SpeechEngine } from './SpeechEngine';
import { SpatialAudioEngine } from './SpatialAudioEngine';
import { HapticsEngine } from './HapticsEngine';
import { SettingsStore } from './SettingsStore';
import { getLanguageMeta } from '../i18n/IndicTranslations';
import type { SupportedLanguage } from '../types';

export type VoiceCaptureStatus =
  | 'OK'
  | 'NO_SPEECH'
  | 'PERMISSION_DENIED'
  | 'UNAVAILABLE'
  | 'CANCELLED';

export interface VoiceCaptureResult {
  status: VoiceCaptureStatus;
  transcript?: string;
  source?: 'sarvam' | 'browser';
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

/** Play crisp ready/done audio tone using the already-unlocked SpatialAudioEngine first */
function playToneChime(startFreq: number, endFreq: number): void {
  if (SpatialAudioEngine.playCueTone(startFreq, endFreq, 0.14, 0.34)) {
    return;
  }
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // Non-fatal
  }
}

/** Encode mono Float32 PCM array into clean 16-bit WAV Blob */
function encodeWav16k(samples: Float32Array, sampleRate = 16000): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  return new Blob([view], { type: 'audio/wav' });
}

/** Convert recorded audio blob into clean 16kHz mono WAV for Sarvam Saaras v4 */
async function convertBlobToWav16k(rawBlob: Blob): Promise<Blob> {
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor || typeof OfflineAudioContext === 'undefined') return rawBlob;

    const tempCtx = new Ctor();
    const arrayBuf = await rawBlob.arrayBuffer();
    const decoded = await tempCtx.decodeAudioData(arrayBuf);
    await tempCtx.close().catch(() => {});

    const targetRate = 16000;
    const targetFrames = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, targetFrames, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);

    const rendered = await offline.startRendering();
    return encodeWav16k(rendered.getChannelData(0), targetRate);
  } catch {
    return rawBlob;
  }
}

class VoiceCommandEngineImpl {
  private listening = false;
  private activeStream: MediaStream | null = null;
  private activeRecognition: SpeechRecognitionLike | null = null;
  private stopEarlyResolver: (() => void) | null = null;
  private onStateChange: ((listening: boolean) => void) | null = null;

  onListeningChange(cb: (listening: boolean) => void): void {
    this.onStateChange = cb;
  }

  isListening(): boolean {
    return this.listening;
  }

  private setListening(val: boolean): void {
    this.listening = val;
    this.onStateChange?.(val);
  }

  /** Triggered if user taps Voice button a second time to submit early */
  finishEarly(): boolean {
    if (!this.listening) return false;
    if (this.stopEarlyResolver) {
      this.stopEarlyResolver();
      this.stopEarlyResolver = null;
      return true;
    }
    if (this.activeRecognition) {
      try {
        this.activeRecognition.stop();
      } catch {
        // ignore
      }
      return true;
    }
    return false;
  }

  cancel(): void {
    this.stopEarlyResolver = null;
    if (this.activeRecognition) {
      try {
        this.activeRecognition.abort();
      } catch {
        // ignore
      }
      this.activeRecognition = null;
    }
    if (this.activeStream) {
      this.activeStream.getTracks().forEach((t) => t.stop());
      this.activeStream = null;
    }
    this.setListening(false);
  }

  /**
   * Capture a spoken voice command immediately inside user gesture:
   * - Stops ongoing TTS/sonar synchronously so TriNetra never hears itself
   * - Activates listening state & rising chime in <10ms
   * - Uses Sarvam Saaras v4 when configured & online, or browser SpeechRecognition fallback
   */
  async listenForCommand(lang: SupportedLanguage): Promise<VoiceCaptureResult> {
    if (this.listening) {
      this.finishEarly();
      return { status: 'CANCELLED' };
    }

    // Stop speech + sonar synchronously (DO NOT wait 4.5s for TTS onend or user gesture expires!)
    SpeechEngine.cancel();
    SpatialAudioEngine.stopAll();
    HapticsEngine.pulse(55);

    this.setListening(true);
    playToneChime(660, 990);

    try {
      // Check key synchronously first so we preserve user activation whenever possible
      const hasDirectSarvam =
        SarvamClient.isOnline() &&
        SettingsStore.get('voiceEngine') !== 'SYSTEM' &&
        SarvamClient.hasDirectKey();

      const canCheckProxy =
        !hasDirectSarvam &&
        SarvamClient.isOnline() &&
        SettingsStore.get('voiceEngine') !== 'SYSTEM';

      const useSarvam =
        hasDirectSarvam || (canCheckProxy && (await SarvamClient.isServerProxyConfigured()));

      if (useSarvam) {
        const sarvamResult = await this.captureAndTranscribeWithSarvam(lang);
        if (sarvamResult.status === 'OK') {
          playToneChime(880, 580);
          return sarvamResult;
        }
        if (sarvamResult.status === 'PERMISSION_DENIED') {
          playToneChime(440, 260);
          return sarvamResult;
        }
        // If Sarvam failed network/empty or unsupported MediaRecorder, try browser SpeechRecognition
        if (sarvamResult.status === 'NO_SPEECH') {
          playToneChime(440, 260);
          return sarvamResult;
        }
      }

      // Fallback: Native Browser SpeechRecognition (try active lang, retry en-IN if unsupported)
      const browserResult = await this.captureWithBrowserRecognition(lang);
      if (browserResult.status === 'OK') {
        playToneChime(880, 580);
        return browserResult;
      }

      playToneChime(440, 260);
      return browserResult;
    } finally {
      this.cancel();
    }
  }

  /**
   * Records mic with adaptive RMS Voice Activity auto-stop (~1.1s trailing silence, 6s max),
   * then immediately releases mic hardware so Bluetooth returns to stereo A2DP.
   */
  private async captureAndTranscribeWithSarvam(lang: SupportedLanguage): Promise<VoiceCaptureResult> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return { status: 'UNAVAILABLE' };
    }

    let stream: MediaStream | null = null;
    let vadCtx: AudioContext | null = null;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: { ideal: 16000 },
        },
        video: false,
      });
      this.activeStream = stream;

      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          const mime = recorder.mimeType || 'audio/webm';
          resolve(new Blob(chunks, { type: mime }));
        };
      });

      recorder.start(150);

      let heardSpeech = false;
      let maxRms = 0;

      // Client-side RMS VAD loop + tap-again finishEarly hook
      await new Promise<void>((resolve) => {
        let finished = false;
        let poll: ReturnType<typeof setInterval> | null = null;
        let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

        const done = () => {
          if (finished) return;
          finished = true;
          this.stopEarlyResolver = null;
          if (poll) clearInterval(poll);
          if (fallbackTimer) clearTimeout(fallbackTimer);
          resolve();
        };

        this.stopEarlyResolver = done;

        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) {
          fallbackTimer = setTimeout(() => {
            heardSpeech = true;
            maxRms = 0.02;
            done();
          }, 3800);
          return;
        }

        vadCtx = new Ctor();
        if (vadCtx.state === 'suspended') {
          vadCtx.resume().catch(() => {});
        }
        const source = vadCtx.createMediaStreamSource(stream!);
        const analyser = vadCtx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const timeData = new Float32Array(analyser.fftSize);
        const startedAt = Date.now();
        let lastSpeechAt = startedAt;

        poll = setInterval(() => {
          if (!this.listening || recorder.state !== 'recording') {
            done();
            return;
          }

          analyser.getFloatTimeDomainData(timeData);
          let sumSq = 0;
          for (let i = 0; i < timeData.length; i++) {
            sumSq += timeData[i] * timeData[i];
          }
          const rms = Math.sqrt(sumSq / timeData.length);
          if (rms > maxRms) maxRms = rms;
          const now = Date.now();

          // Ignore first 180ms so startup click/chime tail never counts as spoken command
          if (now - startedAt > 180 && rms > 0.007) {
            heardSpeech = true;
            lastSpeechAt = now;
          }

          const totalElapsed = now - startedAt;
          const silenceElapsed = now - lastSpeechAt;

          if (
            totalElapsed >= 6500 ||
            (heardSpeech && silenceElapsed >= 1100 && totalElapsed >= 1100) ||
            (!heardSpeech && totalElapsed >= 4200)
          ) {
            done();
          }
        }, 70);
      });

      if (recorder.state === 'recording') {
        recorder.stop();
      }
      const rawBlob = await recordingDone;

      // Release mic BEFORE waiting on network request so stereo A2DP returns immediately
      stream.getTracks().forEach((t) => t.stop());
      this.activeStream = null;
      if (vadCtx) {
        await (vadCtx as AudioContext).close().catch(() => {});
        vadCtx = null;
      }

      if (rawBlob.size < 800 || (!heardSpeech && maxRms < 0.005)) {
        return { status: 'NO_SPEECH' };
      }

      const wavBlob = await convertBlobToWav16k(rawBlob);
      // Pass preferredLang=undefined ('unknown') so code-mixed English & Indic both transcribe accurately
      const res = await SarvamClient.speechToText(wavBlob, undefined, 'codemix');
      if (!res?.transcript) {
        return { status: 'UNAVAILABLE' };
      }
      return { status: 'OK', transcript: res.transcript, source: 'sarvam' };
    } catch (err) {
      if (
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
      ) {
        return { status: 'PERMISSION_DENIED' };
      }
      return { status: 'UNAVAILABLE' };
    } finally {
      this.stopEarlyResolver = null;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      this.activeStream = null;
      if (vadCtx) {
        await (vadCtx as AudioContext).close().catch(() => {});
      }
    }
  }

  private async captureWithBrowserRecognition(lang: SupportedLanguage): Promise<VoiceCaptureResult> {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecCtor) {
      return { status: 'UNAVAILABLE' };
    }

    const primaryLocale = getLanguageMeta(lang).bcp47;
    const firstAttempt = await this.runSingleRecognition(RecCtor, primaryLocale);

    // Retry once in Indian English if browser lacks the selected Indic pack
    if (
      firstAttempt.status === 'UNAVAILABLE' &&
      primaryLocale !== 'en-IN' &&
      primaryLocale !== 'en-US'
    ) {
      return this.runSingleRecognition(RecCtor, 'en-IN');
    }

    return firstAttempt;
  }

  private runSingleRecognition(
    RecCtor: new () => SpeechRecognitionLike,
    locale: string
  ): Promise<VoiceCaptureResult> {
    return new Promise((resolve) => {
      const rec = new RecCtor();
      this.activeRecognition = rec;
      rec.lang = locale;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let latestTranscript = '';
      let settled = false;
      let sawError: VoiceCaptureStatus | null = null;

      const finish = (result: VoiceCaptureResult) => {
        if (settled) return;
        settled = true;
        this.activeRecognition = null;
        clearTimeout(timeout);
        resolve(result);
      };

      const timeout = setTimeout(() => {
        try {
          rec.stop();
        } catch {
          // ignore
        }
        if (latestTranscript) {
          finish({ status: 'OK', transcript: latestTranscript, source: 'browser' });
        } else {
          finish({ status: 'NO_SPEECH' });
        }
      }, 6500);

      rec.onresult = (e: SpeechRecognitionEventLike) => {
        let combined = '';
        for (let i = 0; i < e.results.length; i++) {
          const item = e.results[i];
          if (item?.[0]?.transcript) {
            combined += item[0].transcript + ' ';
          }
          if (item?.isFinal && item?.[0]?.transcript) {
            const finalText = item[0].transcript.trim();
            if (finalText) {
              finish({ status: 'OK', transcript: finalText, source: 'browser' });
              return;
            }
          }
        }
        latestTranscript = combined.trim();
      };

      rec.onerror = (e: SpeechRecognitionErrorEventLike) => {
        if (e?.error === 'not-allowed' || e?.error === 'service-not-allowed') {
          sawError = 'PERMISSION_DENIED';
        } else if (e?.error === 'no-speech' || e?.error === 'aborted') {
          sawError = 'NO_SPEECH';
        } else {
          sawError = 'UNAVAILABLE';
        }
      };

      rec.onend = () => {
        if (latestTranscript) {
          finish({ status: 'OK', transcript: latestTranscript, source: 'browser' });
        } else {
          finish({ status: sawError || 'NO_SPEECH' });
        }
      };

      try {
        rec.start();
      } catch {
        finish({ status: 'UNAVAILABLE' });
      }
    });
  }

  /**
   * Bind Bluetooth headphone / wired lanyard play/pause buttons to trigger Voice Commands
   */
  bindMediaButton(onTrigger: () => void): () => void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return () => {};
    }
    try {
      navigator.mediaSession.setActionHandler('play', onTrigger);
      navigator.mediaSession.setActionHandler('pause', onTrigger);
      return () => {
        try {
          navigator.mediaSession.setActionHandler('play', null);
          navigator.mediaSession.setActionHandler('pause', null);
        } catch {
          // ignore
        }
      };
    } catch {
      return () => {};
    }
  }
}

export const VoiceCommandEngine = new VoiceCommandEngineImpl();
