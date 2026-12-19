// ============================================================
// VisionGuard — Text & Sign Reader Engine
// ============================================================
// Automatic & on-demand reading of street signs, room numbers,
// documents, and notices for visually impaired users.

import { GeminiVisionEngine } from './GeminiVisionEngine';
import { SpeechEngine } from './SpeechEngine';
import { SettingsStore } from './SettingsStore';
import { getPhrase } from '../i18n/IndicTranslations';

class TextReaderEngineImpl {
  private isRunning = false;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private lastReadText = '';
  private lastReadTime = 0;
  private isProcessing = false;

  /** Start automatic periodic text detection */
  start(captureFrame: () => string | null): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastReadText = '';

    const lang = SettingsStore.get('language') || 'hi';
    SpeechEngine.speak(getPhrase(lang, 'text_reader_on'), 'HIGH');

    // Attempt read every 3.5 seconds
    this.intervalId = setInterval(async () => {
      if (!this.isRunning || this.isProcessing) return;
      const frame = captureFrame();
      if (!frame) return;

      this.isProcessing = true;
      try {
        const text = await GeminiVisionEngine.readText(frame);
        if (
          text &&
          !text.includes('No text detected') &&
          text !== this.lastReadText &&
          Date.now() - this.lastReadTime > 4000
        ) {
          this.lastReadText = text;
          this.lastReadTime = Date.now();
          SpeechEngine.speak(text, 'HIGH');
        }
      } catch {
        // Ignored in automatic mode
      } finally {
        this.isProcessing = false;
      }
    }, 3500);
  }

  /** Stop text reading mode */
  stop(): void {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    const lang = SettingsStore.get('language') || 'hi';
    SpeechEngine.speak(getPhrase(lang, 'text_reader_off'), 'MEDIUM');
  }

  isActive(): boolean {
    return this.isRunning;
  }

  /** Single on-demand text read */
  async readNow(captureFrame: () => string | null): Promise<string> {
    const lang = SettingsStore.get('language') || 'hi';
    const frame = captureFrame();
    if (!frame) {
      SpeechEngine.speak(getPhrase(lang, 'camera_not_ready'), 'HIGH');
      return '';
    }

    SpeechEngine.speak(getPhrase(lang, 'reading_text'), 'HIGH');
    try {
      const text = await GeminiVisionEngine.readText(frame);
      SpeechEngine.speak(text, 'HIGH');
      return text;
    } catch {
      SpeechEngine.speak(getPhrase(lang, 'scene_failed'), 'HIGH');
      return '';
    }
  }
}

export const TextReaderEngine = new TextReaderEngineImpl();
