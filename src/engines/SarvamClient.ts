// ============================================================
// TriNetra — Sarvam AI Client (Bulbul v4 Flash TTS & Saaras v4 STT)
// ============================================================
// Integrates Sarvam.ai sovereign Indic speech models with automatic
// fallback from client API subscription key to optional Vercel proxy routes
// (/api/sarvam-tts, /api/sarvam-stt) so keys can stay server-side if desired.

import { SettingsStore } from './SettingsStore';
import { getLanguageMeta } from '../i18n/IndicTranslations';
import type { SupportedLanguage } from '../types';

const SARVAM_TTS_ENDPOINT = 'https://api.sarvam.ai/text-to-speech';
const SARVAM_STT_ENDPOINT = 'https://api.sarvam.ai/speech-to-text';

const NAVIGATION_KEYTERMS = [
  'TriNetra',
  'sonar',
  'haptics',
  'vibration',
  'confidence',
  'flashlight',
  'torch',
  'crosswalk',
  'elevator',
  'stairs',
  'Hindi',
  'Kannada',
  'Tamil',
  'Telugu',
  'Bengali',
  'Marathi',
  'English',
  'currency',
  'barcode',
  'curb',
  'emergency',
];

export interface SarvamSttResult {
  transcript: string;
  languageCode: string | null;
  confidence: number;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const clean = base64.replace(/^data:audio\/[a-zA-Z0-9+.-]+;base64,/, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

class SarvamClientImpl {
  private serverProxyConfigured: boolean | null = null;

  getApiKey(): string {
    const stored = SettingsStore.get('sarvamApiKey')?.trim();
    if (stored) return stored;
    const fromEnv = (import.meta.env.VITE_SARVAM_API_KEY as string | undefined)?.trim();
    return fromEnv || '';
  }

  hasDirectKey(): boolean {
    return this.getApiKey().length > 0;
  }

  async isServerProxyConfigured(): Promise<boolean> {
    if (this.serverProxyConfigured !== null) {
      return this.serverProxyConfigured;
    }
    if (!this.isOnline()) return false;
    try {
      const res = await fetch('/api/sarvam-tts', { method: 'GET' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        this.serverProxyConfigured = false;
        return false;
      }
      const data = await res.json().catch(() => ({}));
      this.serverProxyConfigured = Boolean(data?.configured);
      return this.serverProxyConfigured;
    } catch {
      this.serverProxyConfigured = false;
      return false;
    }
  }

  async isConfigured(): Promise<boolean> {
    if (this.hasDirectKey()) return true;
    return this.isServerProxyConfigured();
  }

  isOnline(): boolean {
    return typeof navigator === 'undefined' ? false : navigator.onLine;
  }

  /**
   * Synthesize speech via Sarvam Bulbul (`bulbul:v4-flash` / `bulbul:v3`).
   * Returns raw WAV audio bytes ready for decodeAudioData or IndexedDB caching.
   */
  async textToSpeech(
    text: string,
    lang: SupportedLanguage,
    pace = 1.0,
    speakerOverride?: string
  ): Promise<ArrayBuffer | null> {
    if (!this.isOnline() || !text.trim()) return null;

    const apiKey = this.getApiKey();
    const meta = getLanguageMeta(lang);
    const clippedText = text.slice(0, 2400);
    const boundedPace = Math.max(0.5, Math.min(2.0, pace));
    const speaker = speakerOverride || SettingsStore.get('sarvamSpeaker')?.trim() || undefined;

    const body: Record<string, unknown> = {
      text: clippedText,
      language_code: meta.sarvamCode,
      model: 'bulbul:v4-flash',
      pace: boundedPace,
      output_audio_codec: 'wav',
      speech_sample_rate: 22050,
      enable_preprocessing: true,
    };
    if (speaker) {
      body.speaker = speaker;
    }

    try {
      const endpoint = apiKey ? SARVAM_TTS_ENDPOINT : '/api/sarvam-tts';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (apiKey) {
        headers['api-subscription-key'] = apiKey;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        return null;
      }

      const json = await response.json();
      const audioBase64 = Array.isArray(json?.audios) ? json.audios[0] : null;
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return null;
      }

      return base64ToArrayBuffer(audioBase64);
    } catch {
      return null;
    }
  }

  /**
   * Transcribe spoken audio command via Sarvam Saaras v4 (`saaras:v4`).
   * Uses `codemix` mode so mixed English + Indian language commands work naturally.
   */
  async speechToText(
    audioBlob: Blob,
    preferredLang?: SupportedLanguage,
    mode: 'codemix' | 'transcribe' | 'translate' = 'codemix'
  ): Promise<SarvamSttResult | null> {
    if (!this.isOnline()) return null;

    const apiKey = this.getApiKey();
    const form = new FormData();
    const ext = audioBlob.type.includes('wav') ? 'wav' : 'webm';
    form.append('file', audioBlob, `command.${ext}`);
    form.append('model', 'saaras:v4');
    form.append('mode', mode);
    form.append(
      'language_code',
      preferredLang ? getLanguageMeta(preferredLang).sarvamCode : 'unknown'
    );
    // Note: Intentionally omit `keyterms` here because saaras:v4 biases low-SNR clips
    // toward outputting keyterms even on empty background noise.

    try {
      const endpoint = apiKey ? SARVAM_STT_ENDPOINT : '/api/sarvam-stt';
      const headers: Record<string, string> = {};
      if (apiKey) {
        headers['api-subscription-key'] = apiKey;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: form,
      });

      if (!response.ok) {
        return null;
      }

      const json = await response.json();
      const transcript = (json?.transcript || '').trim();
      if (!transcript) return null;

      return {
        transcript,
        languageCode: json?.language_code ?? null,
        confidence: typeof json?.language_probability === 'number' ? json.language_probability : 0.85,
      };
    } catch {
      return null;
    }
  }

  /** Validate user's Sarvam subscription key with a lightweight test synthesis */
  async testApiKey(candidateKey: string): Promise<{ success: boolean; message: string }> {
    const trimmed = candidateKey.trim();
    if (!trimmed) {
      return { success: false, message: 'Sarvam API key is empty.' };
    }

    try {
      const response = await fetch(SARVAM_TTS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': trimmed,
        },
        body: JSON.stringify({
          text: 'नमस्ते',
          language_code: 'hi-IN',
          model: 'bulbul:v4-flash',
          output_audio_codec: 'wav',
          speech_sample_rate: 16000,
        }),
      });

      if (response.ok) {
        return { success: true, message: 'Sarvam Bulbul & Saaras API key verified!' };
      }

      const errData = await response.json().catch(() => ({}));
      const msg = errData?.message || errData?.detail || `HTTP ${response.status}`;
      return { success: false, message: `Verification failed: ${msg}` };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Network error testing Sarvam key.',
      };
    }
  }
}

export const SarvamClient = new SarvamClientImpl();
