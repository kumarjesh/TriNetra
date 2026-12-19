// ============================================================
// TriNetra — Hybrid Voice Command Engine
// ============================================================
// Blind-first Push-to-Talk voice command capture with:
// 1. Speech-before-mic gating (never transcribes TriNetra's own voice)
// 2. Real-time RMS Voice Activity Detection (auto-stops 1.1s after silence)
// 3. Immediate mic stream teardown so Bluetooth snaps back to A2DP 3D sonar
// 4. Dual-path STT: Sarvam AI Saaras v4 (`codemix` Indic) -> Browser SpeechRecognition fallback

import { SarvamClient } from './SarvamClient';
import { SpeechEngine } from './SpeechEngine';
import { SpatialAudioEngine } from './SpatialAudioEngine';
import { HapticsEngine } from './HapticsEngine';
import { SettingsStore } from './SettingsStore';
import { getLanguageMeta, getPhrase } from '../i18n/IndicTranslations';
import type { SupportedLanguage } from '../types';

export interface VoiceCaptureResult {
  transcript: string;
  source: 'sarvam' | 'browser';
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

/** Play gentle rising/falling chime to indicate mic opened/closed without verbal clutter */
function playToneChime(startFreq: number, endFreq: number): void {
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
    setTimeout(() => ctx.close().catch(() => {}), 250);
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

/** Convert any browser-recorded blob into clean 16kHz mono WAV for Sarvam Saaras v4 */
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

  cancel(): void {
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
   * Capture a spoken voice command safely:
   * - Stops ongoing TTS/sonar first so TriNetra never hears itself
   * - Uses Sarvam Saaras v4 when configured & online, or browser SpeechRecognition fallback
   */
  async listenForCommand(lang: SupportedLanguage): Promise<VoiceCaptureResult | null> {
    if (this.listening) {
      this.cancel();
      return null;
    }

    // 1. Pause active sonar and finish speaking short "Listening" cue BEFORE opening mic
    SpatialAudioEngine.stopAll();
    HapticsEngine.pulse(55);
    await SpeechEngine.speakAndWait(getPhrase(lang, 'listening_command'), 'CRITICAL_INTERRUPT');

    this.setListening(true);
    playToneChime(660, 990);

    try {
      const sarvamReady =
        SarvamClient.isOnline() &&
        SettingsStore.get('voiceEngine') !== 'SYSTEM' &&
        (await SarvamClient.isConfigured());

      if (sarvamReady) {
        const sarvamTranscript = await this.captureAndTranscribeWithSarvam(lang);
        if (sarvamTranscript) {
          playToneChime(880, 580);
          return { transcript: sarvamTranscript, source: 'sarvam' };
        }
      }

      // Fallback: Native Browser SpeechRecognition
      const browserTranscript = await this.captureWithBrowserRecognition(lang);
      if (browserTranscript) {
        playToneChime(880, 580);
        return { transcript: browserTranscript, source: 'browser' };
      }

      playToneChime(440, 260);
      return null;
    } finally {
      this.cancel();
    }
  }

  /**
   * Records mic with RMS energy Voice Activity auto-stop (~1.1s trailing silence, 6s max),
   * then immediately releases mic hardware so Bluetooth returns to stereo A2DP.
   */
  private async captureAndTranscribeWithSarvam(lang: SupportedLanguage): Promise<string | null> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return null;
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

      // Client-side RMS VAD loop to auto-stop once user finishes speaking
      await new Promise<void>((resolve) => {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) {
          setTimeout(resolve, 4000);
          return;
        }

        vadCtx = new Ctor();
        const source = vadCtx.createMediaStreamSource(stream!);
        const analyser = vadCtx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const timeData = new Float32Array(analyser.fftSize);
        const startedAt = Date.now();
        let heardSpeech = false;
        let lastSpeechAt = startedAt;

        const poll = setInterval(() => {
          if (!this.listening || recorder.state !== 'recording') {
            clearInterval(poll);
            resolve();
            return;
          }

          analyser.getFloatTimeDomainData(timeData);
          let sumSq = 0;
          for (let i = 0; i < timeData.length; i++) {
            sumSq += timeData[i] * timeData[i];
          }
          const rms = Math.sqrt(sumSq / timeData.length);
          const now = Date.now();

          if (rms > 0.018) {
            heardSpeech = true;
            lastSpeechAt = now;
          }

          const totalElapsed = now - startedAt;
          const silenceElapsed = now - lastSpeechAt;

          if (
            totalElapsed >= 6000 ||
            (heardSpeech && silenceElapsed >= 1100 && totalElapsed >= 1200) ||
            (!heardSpeech && totalElapsed >= 3800)
          ) {
            clearInterval(poll);
            resolve();
          }
        }, 80);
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

      if (rawBlob.size < 800) return null;

      const wavBlob = await convertBlobToWav16k(rawBlob);
      const res = await SarvamClient.speechToText(wavBlob, lang, 'codemix');
      return res?.transcript || null;
    } catch {
      return null;
    } finally {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      this.activeStream = null;
      if (vadCtx) {
        await (vadCtx as AudioContext).close().catch(() => {});
      }
    }
  }

  private captureWithBrowserRecognition(lang: SupportedLanguage): Promise<string | null> {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecCtor) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      const rec = new RecCtor();
      this.activeRecognition = rec;
      rec.lang = getLanguageMeta(lang).bcp47;
      rec.continuous = false;
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      let settled = false;
      const finish = (val: string | null) => {
        if (settled) return;
        settled = true;
        this.activeRecognition = null;
        clearTimeout(timeout);
        resolve(val);
      };

      const timeout = setTimeout(() => {
        try {
          rec.stop();
        } catch {
          // ignore
        }
        finish(null);
      }, 6500);

      rec.onresult = (e: SpeechRecognitionEventLike) => {
        const transcript = e.results?.[0]?.[0]?.transcript?.trim() || null;
        finish(transcript);
      };

      rec.onerror = () => {
        finish(null);
      };

      rec.onend = () => {
        finish(null);
      };

      try {
        rec.start();
      } catch {
        finish(null);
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
