// ============================================================
// VisionGuard — Google Gemini Multimodal Vision Engine
// ============================================================
// Connects to Google Gemini API (Gemini 2.0 Flash / 1.5 Flash)
// for on-demand deep scene understanding, OCR text reading,
// specific target finding (doors, elevators, stairs), and currency reading.

import { SettingsStore } from './SettingsStore';
import {
  buildGeminiLanguageInstruction,
  getPhrase,
} from '../i18n/IndicTranslations';

export interface TargetFindResult {
  found: boolean;
  direction: 'left' | 'center' | 'right' | 'not_found';
  distance?: string;
  details: string;
}

class GeminiVisionEngineImpl {
  private isAnalyzing = false;
  private lastSceneImage: string | null = null;
  private lastSceneDescription: string | null = null;

  /** Get active API Key from SettingsStore or environment variables */
  private getApiKey(): string {
    const fromStore = SettingsStore.get('geminiApiKey')?.trim();
    if (fromStore) return fromStore;
    const fromEnv = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
    return fromEnv || '';
  }

  hasApiKey(): boolean {
    return this.getApiKey().length > 0;
  }

  hasRecentScene(): boolean {
    return this.lastSceneImage !== null;
  }

  /** Get active model from SettingsStore or environment variables (defaults to gemini-2.5-flash) */
  private getModel(): string {
    let model: string | undefined = SettingsStore.get('geminiModel')?.trim();
    if (!model) {
      model = (import.meta.env.VITE_GEMINI_MODEL as string | undefined)?.trim();
    }
    // Auto-migrate legacy 2.0-flash to production 2.5-flash
    if (!model || model === 'gemini-2.0-flash') {
      return 'gemini-2.5-flash';
    }
    return model;
  }

  /** Check if currently running a cloud analysis */
  isBusy(): boolean {
    return this.isAnalyzing;
  }

  /**
   * Helper to strip data:image/... prefix for API submission
   */
  private cleanBase64(dataUrl: string): { mimeType: string; data: string } {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1], data: match[2] };
    }
    return { mimeType: 'image/jpeg', data: dataUrl };
  }

  /**
   * Generic caller to Gemini generateContent endpoint
   */
  private async callGemini(
    prompt: string,
    imageBase64: string,
    systemInstruction?: string
  ): Promise<string> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('NO_API_KEY');
    }

    const model = this.getModel();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const { mimeType, data } = this.cleanBase64(imageBase64);

    const payload: {
      contents: Array<{
        parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
      }>;
      systemInstruction?: { parts: Array<{ text: string }> };
      generationConfig?: { temperature: number; maxOutputTokens: number };
    } = {
      contents: [
        {
          parts: [
            { inlineData: { mimeType, data } },
            { text: prompt },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 350,
      },
    };

    if (systemInstruction) {
      payload.systemInstruction = {
        parts: [{ text: systemInstruction }],
      };
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const msg = errorData?.error?.message || `HTTP ${response.status}`;
      throw new Error(`GEMINI_API_ERROR: ${msg}`);
    }

    const json = await response.json();
    const candidate = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidate) {
      throw new Error('EMPTY_RESPONSE');
    }

    return candidate.trim();
  }

  /**
   * 1. Describe Scene: Natural language spatial orientation for blind pedestrian
   */
  async describeScene(
    imageBase64: string,
    fallbackObjectsSummary?: string
  ): Promise<string> {
    const lang = SettingsStore.get('language') || 'hi';
    const apiKey = this.getApiKey();
    if (!apiKey) {
      if (fallbackObjectsSummary) {
        return `${fallbackObjectsSummary}.`;
      }
      return 'Google Gemini API key not configured. Open Settings with two fingers to add your free Google AI key.';
    }

    this.lastSceneImage = imageBase64;
    this.isAnalyzing = true;
    try {
      const langDirective = buildGeminiLanguageInstruction(lang);
      const systemPrompt =
        'You are TriNetra, a real-time spatial navigation assistant for a completely blind pedestrian. ' +
        'Describe this scene in exactly 2 short, concise sentences. ' +
        'Identify walkable ground path, key obstacles, doors, stairs, or important items using clock directions ' +
        '(e.g., 12 o\'clock, 2 o\'clock, 9 o\'clock) and approximate distance. ' +
        'Never use visual metaphors. Prioritize walking safety. ' +
        langDirective;

      const result = await this.callGemini(
        'Describe what is directly ahead of me and where I can safely walk.',
        imageBase64,
        systemPrompt
      );
      this.lastSceneDescription = result;
      return result;
    } finally {
      this.isAnalyzing = false;
    }
  }

  /**
   * 1b. Conversational Follow-up Q&A on last captured scene
   */
  async askFollowUp(question: string): Promise<string> {
    const lang = SettingsStore.get('language') || 'hi';
    if (!this.lastSceneImage) {
      return getPhrase(lang, 'no_recent_scene');
    }
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return 'Google Gemini API key not configured.';
    }

    this.isAnalyzing = true;
    try {
      const langDirective = buildGeminiLanguageInstruction(lang);
      const systemPrompt =
        'You are TriNetra assisting a blind user with follow-up questions about the scene they just captured. ' +
        'Answer directly in 1 to 2 short, clear spoken sentences. ' +
        `Previous summary: "${this.lastSceneDescription || 'N/A'}". ` +
        langDirective;

      return await this.callGemini(question, this.lastSceneImage, systemPrompt);
    } finally {
      this.isAnalyzing = false;
    }
  }

  /**
   * 2. Read Text & Signs (OCR)
   */
  async readText(imageBase64: string): Promise<string> {
    const lang = SettingsStore.get('language') || 'hi';
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return 'Google OCR requires an API key in Settings.';
    }

    this.isAnalyzing = true;
    try {
      const langDirective = buildGeminiLanguageInstruction(lang);
      const systemPrompt =
        'You are an expert OCR engine for a blind user. ' +
        'Read all visible printed or handwritten text accurately (signs, room numbers, medicine labels, dates, currency). ' +
        'If the sign is in English or another script, transcribe the exact names/numbers accurately and explain briefly if needed. ' +
        'If no text is visible or legible, say that cleanly. ' +
        langDirective;

      return await this.callGemini(
        'Read all visible text in this image accurately.',
        imageBase64,
        systemPrompt
      );
    } finally {
      this.isAnalyzing = false;
    }
  }

  /**
   * 3. Find Specific Target (Door, Elevator, Stairs, Crosswalk, Chair, etc.)
   */
  async findTarget(
    imageBase64: string,
    targetName: string
  ): Promise<TargetFindResult> {
    const lang = SettingsStore.get('language') || 'hi';
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        found: false,
        direction: 'not_found',
        details: 'API key not configured in Settings.',
      };
    }

    this.isAnalyzing = true;
    try {
      const langDirective = buildGeminiLanguageInstruction(lang);
      const prompt =
        `Is there a ${targetName} visible in this image? ` +
        `Reply in strict JSON with no markdown formatting: ` +
        `{"found": boolean, "direction": "left" | "center" | "right" | "not_found", "distance": "approximate distance", "details": "one very short sentence telling a blind person where it is; for the details field only: ${langDirective}"}`;

      const raw = await this.callGemini(prompt, imageBase64);
      const cleanJson = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleanJson);
      return {
        found: Boolean(parsed.found),
        direction: parsed.direction || 'not_found',
        distance: parsed.distance,
        details: parsed.details || '',
      };
    } catch {
      return {
        found: false,
        direction: 'not_found',
        details: getPhrase(lang, 'target_not_found'),
      };
    } finally {
      this.isAnalyzing = false;
    }
  }

  /**
   * 4. Identify Currency & Banknotes
   */
  async readCurrency(imageBase64: string): Promise<string> {
    const lang = SettingsStore.get('language') || 'hi';
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return 'Currency detection requires an API key in Settings.';
    }

    this.isAnalyzing = true;
    try {
      const langDirective = buildGeminiLanguageInstruction(lang);
      const prompt =
        'Identify any paper banknote or currency bill in this image clearly. ' +
        'State the country, denomination, and currency name in one direct sentence. ' +
        'If no currency is visible, state that clearly. ' +
        langDirective;

      return await this.callGemini(prompt, imageBase64);
    } finally {
      this.isAnalyzing = false;
    }
  }

  /**
   * Test user API Key
   */
  async testApiKey(apiKey: string): Promise<{ success: boolean; message: string }> {
    if (!apiKey.trim()) {
      return { success: false, message: 'API key is empty.' };
    }

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey.trim()}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Respond with OK' }] }],
          generationConfig: { maxOutputTokens: 5 },
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return {
          success: false,
          message: err?.error?.message || `HTTP ${res.status}: Invalid key`,
        };
      }

      return { success: true, message: 'Google Gemini API key verified successfully!' };
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Network error';
      return { success: false, message: msg };
    }
  }
}

export const GeminiVisionEngine = new GeminiVisionEngineImpl();
