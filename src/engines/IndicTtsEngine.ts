// ============================================================
// TriNetra — Indic Text-to-Speech Engine (Offline + Sarvam Bulbul)
// ============================================================
// 3-Tier TTS Architecture optimized for blind pedestrian safety:
// 1. Zero-latency (<10ms) Memory + IndexedDB AudioBuffer Cache (works 100% offline).
// 2. Native BCP-47 Web SpeechSynthesis with full rate support (0.6x–1.8x).
// 3. Optional Sarvam Bulbul v4 Flash Cloud Upgrade & Offline Phrase Pack Downloader.
// Safety rule: Urgent collision warnings NEVER wait on cloud calls when uncached.

import {
  SUPPORTED_LANGUAGES,
  getCoreOfflinePhrases,
  type SupportedLanguage,
} from '../i18n/IndicTranslations';
import { SarvamClient } from './SarvamClient';
import { SettingsStore } from './SettingsStore';
import type { AlertPriority } from '../types';

const IDB_NAME = 'trinetra_voice_cache';
const IDB_STORE = 'phrases';
const IDB_VERSION = 1;

class IndicTtsEngineImpl {
  private audioCtx: AudioContext | null = null;
  private currentLanguage: SupportedLanguage = 'hi';
  private voiceCache: Map<string, AudioBuffer> = new Map();
  private activeSource: AudioBufferSourceNode | null = null;
  private isSynthesizing = false;
  private idbPromise: Promise<IDBDatabase | null> | null = null;

  private openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (this.idbPromise) return this.idbPromise;

    this.idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.idbPromise;
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  setLanguage(lang: SupportedLanguage): void {
    this.currentLanguage = lang;
  }

  getLanguage(): SupportedLanguage {
    return this.currentLanguage;
  }

  /**
   * Speak localized text at explicit playback speed (0.6x–1.8x).
   */
  async speak(
    text: string,
    priority: AlertPriority = 'MEDIUM',
    onEnd?: () => void,
    rate = 1.1
  ): Promise<boolean> {
    if (typeof window === 'undefined' || !text.trim()) {
      onEnd?.();
      return false;
    }

    const lang = this.currentLanguage;
    const boundedRate = Math.max(0.6, Math.min(1.8, rate));
    const cacheKey = `${lang}:${text}`;

    if (priority === 'CRITICAL_INTERRUPT') {
      this.stopActiveSource();
    }

    // Tier 1a: In-memory decoded AudioBuffer (<5ms)
    const memCached = this.voiceCache.get(cacheKey);
    if (memCached) {
      this.playBuffer(memCached, boundedRate, onEnd);
      return true;
    }

    // Tier 1b: Persistent IndexedDB offline cache (for pre-cached Bulbul phrases)
    const diskCached = await this.loadFromIdb(cacheKey);
    if (diskCached) {
      const decoded = await this.decodeAudioBytes(diskCached);
      if (decoded) {
        this.voiceCache.set(cacheKey, decoded);
        this.playBuffer(decoded, boundedRate, onEnd);
        return true;
      }
    }

    const voiceMode = SettingsStore.get('voiceEngine');

    // Tier 2: Sarvam Bulbul v4 Flash (when enabled, online, and not safety-critical uncached)
    const allowSarvamNetwork =
      voiceMode === 'SARVAM_CLOUD' &&
      SarvamClient.isOnline() &&
      priority !== 'CRITICAL_INTERRUPT';

    if (allowSarvamNetwork) {
      const wavBytes = await SarvamClient.textToSpeech(text, lang, boundedRate);
      if (wavBytes) {
        // Persist short/medium navigation phrases into IndexedDB for future offline playback
        if (text.length <= 180) {
          void this.saveToIdb(cacheKey, wavBytes.slice(0));
        }
        const decoded = await this.decodeAudioBytes(wavBytes);
        if (decoded) {
          this.voiceCache.set(cacheKey, decoded);
          // Sarvam already synthesized at requested pace; play at 1.0x
          this.playBuffer(decoded, 1.0, onEnd);
          return true;
        }
      }
    }

    // Tier 3: Native BCP-47 SpeechSynthesis (instant offline / zero-latency fallback)
    if (priority === 'CRITICAL_INTERRUPT' && voiceMode === 'SARVAM_CLOUD' && SarvamClient.isOnline()) {
      // Background warm cache for next time this urgent alert fires
      void this.warmPhrase(text, lang);
    }

    const langMeta =
      SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];
    if (window.speechSynthesis) {
      return this.speakNativeIndic(text, langMeta.bcp47, priority, boundedRate, onEnd);
    }

    onEnd?.();
    return false;
  }

  private async warmPhrase(text: string, lang: SupportedLanguage): Promise<void> {
    const cacheKey = `${lang}:${text}`;
    if (this.voiceCache.has(cacheKey)) return;
    const wav = await SarvamClient.textToSpeech(text, lang, 1.05);
    if (!wav) return;
    await this.saveToIdb(cacheKey, wav.slice(0));
    const decoded = await this.decodeAudioBytes(wav);
    if (decoded) {
      this.voiceCache.set(cacheKey, decoded);
    }
  }

  /**
   * Pre-download core navigation alerts for a language using Sarvam Bulbul
   * so the blind user hears expressive human Indic audio even in Airplane Mode.
   */
  async precacheOfflineVoicePack(
    lang: SupportedLanguage,
    onProgress?: (done: number, total: number) => void
  ): Promise<{ cached: number; total: number }> {
    const phrases = getCoreOfflinePhrases(lang);
    let cached = 0;

    for (let i = 0; i < phrases.length; i++) {
      const phrase = phrases[i];
      const key = `${lang}:${phrase}`;
      const existing = this.voiceCache.has(key) || (await this.loadFromIdb(key)) !== null;

      if (existing) {
        cached++;
        onProgress?.(i + 1, phrases.length);
        continue;
      }

      const wav = await SarvamClient.textToSpeech(phrase, lang, 1.05);
      if (wav) {
        await this.saveToIdb(key, wav.slice(0));
        const decoded = await this.decodeAudioBytes(wav);
        if (decoded) {
          this.voiceCache.set(key, decoded);
        }
        cached++;
      }
      onProgress?.(i + 1, phrases.length);
    }

    return { cached, total: phrases.length };
  }

  async getCachedPhraseCount(lang: SupportedLanguage): Promise<number> {
    const db = await this.openDb();
    if (!db) return 0;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAllKeys();
        req.onsuccess = () => {
          const keys = (req.result || []) as string[];
          resolve(keys.filter((k) => String(k).startsWith(`${lang}:`)).length);
        };
        req.onerror = () => resolve(0);
      } catch {
        resolve(0);
      }
    });
  }

  private async decodeAudioBytes(bytes: ArrayBuffer): Promise<AudioBuffer | null> {
    const ctx = this.getAudioContext();
    if (!ctx) return null;
    try {
      return await ctx.decodeAudioData(bytes.slice(0));
    } catch {
      return null;
    }
  }

  private async loadFromIdb(key: string): Promise<ArrayBuffer | null> {
    const db = await this.openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve((req.result as ArrayBuffer | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async saveToIdb(key: string, bytes: ArrayBuffer): Promise<void> {
    const db = await this.openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.put(bytes, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  /** Native Indic speech synthesis with proper language tag and rate */
  private speakNativeIndic(
    text: string,
    bcp47: string,
    priority: AlertPriority,
    rate: number,
    onEnd?: () => void
  ): boolean {
    const synth = window.speechSynthesis;
    if (!synth) return false;

    if (priority === 'CRITICAL_INTERRUPT') {
      synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = bcp47;
    utterance.rate = Math.max(0.6, Math.min(1.8, rate));
    utterance.pitch = priority === 'CRITICAL_INTERRUPT' ? 1.06 : 1.0;

    const voices = synth.getVoices();
    const langPrefix = bcp47.split('-')[0].toLowerCase();
    const matchingVoice =
      voices.find((v) => v.lang.toLowerCase().replace('_', '-') === bcp47.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onend = () => {
      this.isSynthesizing = false;
      onEnd?.();
    };

    utterance.onerror = () => {
      this.isSynthesizing = false;
      onEnd?.();
    };

    this.isSynthesizing = true;
    synth.speak(utterance);
    return true;
  }

  private playBuffer(buffer: AudioBuffer, rate: number, onEnd?: () => void): void {
    const ctx = this.getAudioContext();
    if (!ctx) {
      onEnd?.();
      return;
    }

    this.stopActiveSource();

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = Math.max(0.6, Math.min(1.8, rate));
    source.connect(ctx.destination);

    this.isSynthesizing = true;
    this.activeSource = source;

    source.onended = () => {
      if (this.activeSource === source) {
        this.activeSource = null;
      }
      this.isSynthesizing = false;
      onEnd?.();
    };

    source.start(0);
  }

  private stopActiveSource(): void {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeSource = null;
    }
  }

  cacheVoiceBuffer(key: string, buffer: AudioBuffer): void {
    this.voiceCache.set(`${this.currentLanguage}:${key}`, buffer);
  }

  cancel(): void {
    this.stopActiveSource();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    this.isSynthesizing = false;
  }

  isBusy(): boolean {
    return this.isSynthesizing;
  }
}

export const IndicTtsEngine = new IndicTtsEngineImpl();
