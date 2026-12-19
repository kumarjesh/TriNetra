// ============================================================
// TriNetra — Real-World Blind Assistive Tools Engine
// ============================================================
// Offline-first utilities tailored for daily blind independence:
// 1. Center Color & Shade Classifier (RGB -> HSL -> 7 Indic Languages)
// 2. Hardware Barcode & UPI QR Code Reader (Chrome BarcodeDetector API)
// 3. Lightweight Optical Curb / Stair-Edge / Drop-Off Guard
// 4. Emergency SOS GPS Coordinates & Share / SMS Dispatcher

import { localizeColorName, getPhrase } from '../i18n/IndicTranslations';
import { SettingsStore } from './SettingsStore';
import { SpeechEngine } from './SpeechEngine';
import { HapticsEngine } from './HapticsEngine';
import type { SupportedLanguage } from '../types';

interface DetectedBarcodeLike {
  rawValue: string;
  format?: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<DetectedBarcodeLike[]>;
}

interface BarcodeDetectorConstructorLike {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [h * 60, s, l];
}

class AssistiveToolsEngineImpl {
  private sampleCanvas: HTMLCanvasElement | null = null;
  private sampleCtx: CanvasRenderingContext2D | null = null;
  private curbCanvas: HTMLCanvasElement | null = null;
  private curbCtx: CanvasRenderingContext2D | null = null;
  private lastCurbCheck = 0;
  private lastCurbWarn = 0;
  private curbConsecutiveHits = 0;

  private getSampleCtx(): CanvasRenderingContext2D | null {
    if (!this.sampleCanvas) {
      this.sampleCanvas = document.createElement('canvas');
      this.sampleCanvas.width = 24;
      this.sampleCanvas.height = 24;
      this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });
    }
    return this.sampleCtx;
  }

  private getCurbCtx(): CanvasRenderingContext2D | null {
    if (!this.curbCanvas) {
      this.curbCanvas = document.createElement('canvas');
      this.curbCanvas.width = 96;
      this.curbCanvas.height = 72;
      this.curbCtx = this.curbCanvas.getContext('2d', { willReadFrequently: true });
    }
    return this.curbCtx;
  }

  /**
   * 1. Offline Color & Shade Identifier (for clothing, bills, doors)
   */
  identifyCenterColor(video: HTMLVideoElement, lang: SupportedLanguage): string | null {
    if (video.readyState < 2 || video.videoWidth === 0) return null;
    const ctx = this.getSampleCtx();
    if (!ctx) return null;

    const cropSize = Math.min(video.videoWidth, video.videoHeight) * 0.14;
    const sx = (video.videoWidth - cropSize) / 2;
    const sy = (video.videoHeight - cropSize) / 2;

    ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    const pixels = data.length / 4;

    for (let i = 0; i < data.length; i += 4) {
      rSum += data[i];
      gSum += data[i + 1];
      bSum += data[i + 2];
    }

    const r = rSum / pixels;
    const g = gSum / pixels;
    const b = bSum / pixels;
    const [h, s, l] = rgbToHsl(r, g, b);

    let baseKey = 'gray';
    let shadeKey: 'light' | 'dark' | null = null;

    if (l < 0.16) {
      baseKey = 'black';
    } else if (l > 0.85 && s < 0.25) {
      baseKey = 'white';
    } else if (s < 0.14) {
      baseKey = 'gray';
    } else {
      if (l < 0.34) shadeKey = 'dark';
      else if (l > 0.68) shadeKey = 'light';

      if (h < 18 || h >= 340) baseKey = s < 0.55 && l < 0.45 ? 'brown' : 'red';
      else if (h < 42) baseKey = l < 0.42 ? 'brown' : 'orange';
      else if (h < 70) baseKey = 'yellow';
      else if (h < 165) baseKey = 'green';
      else if (h < 255) baseKey = 'blue';
      else if (h < 305) baseKey = 'purple';
      else baseKey = 'pink';
    }

    const localizedColor = localizeColorName(baseKey, lang);
    if (shadeKey) {
      return `${localizeColorName(shadeKey, lang)} ${localizedColor}`;
    }
    return localizedColor;
  }

  /**
   * 2. Hardware Barcode & UPI QR Scanner (Offline via Chrome BarcodeDetector API)
   */
  async scanBarcode(video: HTMLVideoElement, lang: SupportedLanguage): Promise<string | null> {
    if (video.readyState < 2) return null;

    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructorLike }
    ).BarcodeDetector;

    if (!DetectorCtor) {
      return null;
    }

    try {
      const detector = new DetectorCtor({
        formats: ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });
      const results = await detector.detect(video);
      if (!results || results.length === 0) {
        return getPhrase(lang, 'qr_not_found');
      }

      const raw = results[0].rawValue?.trim();
      if (!raw) return getPhrase(lang, 'qr_not_found');

      // Parse UPI payment QR cleanly
      if (raw.toLowerCase().startsWith('upi://pay')) {
        try {
          const url = new URL(raw);
          const pn = url.searchParams.get('pn') || 'Unknown recipient';
          const am = url.searchParams.get('am');
          const tn = url.searchParams.get('tn');
          const parts = [`UPI QR: ${pn}`];
          if (am) parts.push(`Rupees ${am}`);
          if (tn) parts.push(tn);
          return parts.join(', ');
        } catch {
          return raw;
        }
      }

      return raw;
    } catch {
      return null;
    }
  }

  /**
   * 3. Lightweight Optical Curb / Step-Edge / Floor Change Guard (~2 FPS)
   * Looks for abrupt parallel horizontal edge bands or sudden luminance drops
   * in the bottom ground corridor (bottom 35% of the frame) as an extra advisory cue.
   */
  evaluateCurbGuard(video: HTMLVideoElement): void {
    if (!SettingsStore.get('curbGuardEnabled')) return;
    if (video.readyState < 2 || video.videoWidth === 0) return;

    const now = Date.now();
    if (now - this.lastCurbCheck < 500) return; // Max 2 checks/sec
    this.lastCurbCheck = now;

    // Cooldown between spoken warnings so it never nags while walking on tiles
    if (now - this.lastCurbWarn < 8000) return;

    const ctx = this.getCurbCtx();
    if (!ctx) return;

    const w = 96;
    const h = 72;
    ctx.drawImage(video, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    // Analyze central horizontal strip in lower 35% of frame (y = 46..68, x = 20..76)
    const xStart = 20;
    const xEnd = 76;
    const yStart = 46;
    const yEnd = 68;
    const span = xEnd - xStart;

    let strongEdgeRows = 0;
    let prevRowMean = -1;
    let maxRowDrop = 0;

    for (let y = yStart; y < yEnd; y++) {
      let rowSum = 0;
      for (let x = xStart; x < xEnd; x++) {
        const idx = (y * w + x) * 4;
        rowSum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }
      const rowMean = rowSum / span;
      if (prevRowMean >= 0) {
        const diff = Math.abs(rowMean - prevRowMean);
        if (diff > 22) {
          strongEdgeRows++;
          if (diff > maxRowDrop) maxRowDrop = diff;
        }
      }
      prevRowMean = rowMean;
    }

    // Either a sharp step/drop (>42 lum jump) or multiple stacked horizontal stair risers (>=3)
    const looksLikeStepOrCurb = strongEdgeRows >= 3 || (strongEdgeRows >= 2 && maxRowDrop > 38);

    if (looksLikeStepOrCurb) {
      this.curbConsecutiveHits++;
      if (this.curbConsecutiveHits >= 2) {
        this.curbConsecutiveHits = 0;
        this.lastCurbWarn = now;
        const lang = SettingsStore.get('language') || 'hi';
        HapticsEngine.trigger('WARNING', 'center');
        SpeechEngine.speak(getPhrase(lang, 'step_warning'), 'HIGH', 'WARNING');
      }
    } else {
      this.curbConsecutiveHits = 0;
    }
  }

  /**
   * 4. Emergency SOS Location Reader & Share / SMS Launcher
   */
  async triggerSos(lang: SupportedLanguage): Promise<void> {
    HapticsEngine.pulse(120);

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      SpeechEngine.speak('GPS location is unavailable on this device.', 'CRITICAL_INTERRUPT');
      return;
    }

    SpeechEngine.speak(getPhrase(lang, 'sos_triggered'), 'HIGH');

    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 15000,
        });
      });

      const lat = pos.coords.latitude.toFixed(5);
      const lng = pos.coords.longitude.toFixed(5);
      const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
      const message = `SOS Emergency from TriNetra. My live location: ${mapsUrl}`;

      const emergencyPhone = SettingsStore.get('emergencyContactPhone')?.trim();
      if (emergencyPhone) {
        const cleanPhone = emergencyPhone.replace(/[^+\d]/g, '');
        if (cleanPhone) {
          window.open(`sms:${cleanPhone}?body=${encodeURIComponent(message)}`, '_blank');
          SpeechEngine.speak(`Location ready for ${emergencyPhone}.`, 'CRITICAL_INTERRUPT');
          return;
        }
      }

      if (navigator.share) {
        await navigator.share({
          title: 'TriNetra SOS Location',
          text: message,
          url: mapsUrl,
        });
      } else {
        SpeechEngine.speak(`Latitude ${lat}, Longitude ${lng}.`, 'CRITICAL_INTERRUPT');
      }
    } catch {
      SpeechEngine.speak('Could not read GPS location. Please move near an open sky.', 'HIGH');
    }
  }
}

export const AssistiveToolsEngine = new AssistiveToolsEngineImpl();
