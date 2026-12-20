// ============================================================
// TriNetra — Multilingual Voice Command Intent Parser
// ============================================================
// Deterministically parses natural English, Hindi/Hinglish, Kannada/Kanglish,
// Tamil, Telugu, Bengali, and Marathi voice commands into exact Settings
// updates and live navigation actions—with zero LLM latency.

import type {
  AppTheme,
  FindTargetType,
  HapticIntensity,
  SupportedLanguage,
  VerbosityMode,
  VoiceEngineMode,
} from '../types';

export type ParsedVoiceIntent =
  | { type: 'SET_LANGUAGE'; language: SupportedLanguage }
  | { type: 'SET_SPEED'; rate: number }
  | { type: 'ADJUST_SPEED'; delta: number }
  | { type: 'SET_VERBOSITY'; mode: VerbosityMode }
  | { type: 'SET_HAPTICS'; intensity: HapticIntensity }
  | { type: 'SET_CAMERA_PRESET'; preset: string }
  | { type: 'SET_CONFIDENCE'; threshold: number }
  | { type: 'ADJUST_CONFIDENCE'; delta: number }
  | { type: 'SET_AMBIENT_INTERVAL'; seconds: number }
  | { type: 'SET_FIND_TARGET'; target: FindTargetType; activate: boolean }
  | { type: 'STOP_FIND_TARGET' }
  | { type: 'SET_THEME'; theme: AppTheme }
  | { type: 'SET_DEBUG_OVERLAY'; enabled: boolean }
  | { type: 'SET_VOICE_ENGINE'; mode: VoiceEngineMode }
  | { type: 'SET_CURB_GUARD'; enabled: boolean }
  | { type: 'TORCH'; state: 'on' | 'off' | 'toggle' }
  | { type: 'SCANNING'; state: 'start' | 'pause' | 'emergency' }
  | { type: 'REPEAT_SUMMARY' }
  | { type: 'ANNOUNCE_STATUS' }
  | { type: 'DESCRIBE_SCENE' }
  | { type: 'READ_TEXT'; action: 'toggle' | 'on' | 'off' }
  | { type: 'READ_CURRENCY' }
  | { type: 'SCAN_BARCODE' }
  | { type: 'CHECK_COLOR' }
  | { type: 'LIGHT_DETECTOR'; action: 'toggle' | 'on' | 'off' }
  | { type: 'SETTINGS_MODAL'; open: boolean }
  | { type: 'SOS_LOCATION' }
  | { type: 'VOICE_HELP' }
  | { type: 'FOLLOW_UP_QUESTION'; question: string };

const LANGUAGE_PATTERNS: Array<[SupportedLanguage, RegExp]> = [
  ['kn', /\b(kannada|kanada)\b|ಕನ್ನಡ|कन्नड़|कन्नड/i],
  ['hi', /\b(hindi)\b|हिन्दी|हिंदी|ಹಿಂದಿ/i],
  ['ta', /\b(tamil)\b|தமிழ்|तमिल|ತಮಿಳು/i],
  ['te', /\b(telugu)\b|తెలుగు|तेलुगु|तेलुगू|ತೆಲುಗು/i],
  ['bn', /\b(bengali|bangla)\b|বাংলা|बंगाली|बांग्ला|ಬಂಗಾಳಿ/i],
  ['mr', /\b(marathi)\b|मराठी|ಮರಾಠಿ/i],
  ['en', /\b(english)\b|अंग्रेजी|अंग्रेज़ी|ಇಂಗ್ಲಿಷ್|इंगलिश/i],
];

const TARGET_PATTERNS: Array<[FindTargetType, RegExp]> = [
  ['door', /\b(door|exit|gate|entrance)\b|दरवाज|दरवाज़|ಬಾಗಿಲು|கதவு|తలుపు|দরজা/i],
  ['stairs', /\b(stair|stairs|steps|step|staircase)\b|सीढ़|सीढ|ಮೆಟ್ಟಿಲು|படிகள்|మెట్లు|সিঁড়ি|जिना/i],
  ['elevator', /\b(elevator|lift)\b|लिफ्ट|ಲಿಫ್ಟ್/i],
  ['crosswalk', /\b(crosswalk|zebra|crossing)\b|क्रॉसिंग|जेब्रा|ಕ್ರಾಸಿಂಗ್/i],
  ['trash can', /\b(trash|bin|dustbin|garbage)\b|कूड़ेदान|डस्टबिन|कचरा|ಕಸದ/i],
  ['chair', /\b(chair|seat|bench)\b|कुर्सी|ಕುರ್ಚಿ|நாற்காலி|కుర్చీ|চেয়ার|खुर्ची/i],
  ['person', /\b(person|people|human|someone)\b|व्यक्ति|आदमी|इंसान|ವ್ಯಕ್ತಿ|நபர்|వ్యక్తి|ব্যক্তি|व्यक्ती/i],
];

/** Extract decimal or integer number from spoken text (including English/Hindi/Kannada words) */
function extractFirstNumber(text: string): number | null {
  const tokenMap: Array<[string[], string]> = [
    [['zero', 'शून्य', 'ಸೊನ್ನೆ'], '0'],
    [['one', 'एक', 'ಒಂದು'], '1'],
    [['two', 'दो', 'ಎರಡು'], '2'],
    [['three', 'तीन', 'ಮೂರು'], '3'],
    [['four', 'चार', 'ನಾಲ್ಕು'], '4'],
    [['five', 'पांच', 'पाँच', 'ಐದು'], '5'],
    [['six', 'छह', 'छे', 'ಆರು'], '6'],
    [['seven', 'सात', 'ಏಳು'], '7'],
    [['eight', 'आठ', 'ಎಂಟು'], '8'],
    [['nine', 'नौ', 'ಒಂಬತ್ತು'], '9'],
  ];

  let normalized = ` ${text} `;
  for (const [words, digit] of tokenMap) {
    const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    normalized = normalized.replace(new RegExp(`(^|\\s)(?:${escaped})(?=$|\\s)`, 'gi'), `$1${digit}`);
  }
  normalized = normalized
    .replace(/\s*(point|dot|दशमलव|पॉइंट|ಪಾಯಿಂಟ್)\s*/gi, '.')
    .replace(/(\d)\s*\.\s*(\d)/g, '$1.$2');

  const match = normalized.match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const val = parseFloat(match[0]);
  return Number.isFinite(val) ? val : null;
}

export function parseVoiceCommand(rawTranscript: string): ParsedVoiceIntent | null {
  const text = rawTranscript.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // 1. Voice Help / Commands list
  if (
    /\b(what can i say|voice help|commands|help menu)\b|मदद|कमांड बताओ|ಸಹಾಯ/i.test(text) &&
    !/\b(sos|emergency|danger|accident)\b/i.test(text)
  ) {
    return { type: 'VOICE_HELP' };
  }

  // 2. Emergency SOS & Location Share
  if (/\b(sos|share location|send location|my location|where am i|emergency help)\b|मेरा स्थान|लोकेशन भेजो|ನನ್ನ ಸ್ಥಳ/i.test(text)) {
    return { type: 'SOS_LOCATION' };
  }

  // 3. Emergency Stop / Pause / Resume
  if (/\b(emergency|kill switch|emergency stop|emergency pause)\b|आपातकालीन|तुर्तु/i.test(text)) {
    return { type: 'SCANNING', state: 'emergency' };
  }
  if (/\b(pause|stop scanning|mute alerts|be quiet|shut up)\b|रोको|बंद करो स्कैनिंग|ವಿರಾಮ/i.test(text) && !/\bfind/i.test(text)) {
    if (/\bsetting/i.test(text)) return { type: 'SETTINGS_MODAL', open: false };
    if (/\b(text|read|ocr)/i.test(text)) return { type: 'READ_TEXT', action: 'off' };
    if (/\blight/i.test(text)) return { type: 'LIGHT_DETECTOR', action: 'off' };
    if (/\bfind|target/i.test(text)) return { type: 'STOP_FIND_TARGET' };
    return { type: 'SCANNING', state: 'pause' };
  }
  if (/\b(resume|start scanning|start scan|continue scanning|begin scanning)\b|चालू करो|शुरू करो|ಪ್ರಾರಂಭಿಸಿ/i.test(text)) {
    return { type: 'SCANNING', state: 'start' };
  }
  if (/^(start|resume|scan|enter)$/i.test(lower)) {
    return { type: 'SCANNING', state: 'start' };
  }

  // 4. Language switching
  for (const [lang, pattern] of LANGUAGE_PATTERNS) {
    if (pattern.test(text) && !/\b(read|translate)\b/i.test(text)) {
      return { type: 'SET_LANGUAGE', language: lang };
    }
  }

  // 5. Voice Speed (0.6x - 1.8x)
  if (/\b(speed|pace|rate|speech rate|voice speed|faster|slower|slow down|speed up)\b|स्पीड|रफ्तार|तेज बोलो|धीरे बोलो|ವೇಗ|ನಿಧಾನ/i.test(text)) {
    const num = extractFirstNumber(text);
    if (num !== null) {
      const clamped = num > 5 ? num / 100 : num; // Handle e.g. "140 percent" -> 1.4 or "1.4" -> 1.4
      if (clamped >= 0.5 && clamped <= 2.0) {
        return { type: 'SET_SPEED', rate: Math.max(0.6, Math.min(1.8, Math.round(clamped * 10) / 10)) };
      }
    }
    if (/\b(fast|faster|increase|up|high)\b|तेज|बढ़ा|ಹೆಚ್ಚು/i.test(text)) {
      return { type: 'ADJUST_SPEED', delta: 0.2 };
    }
    if (/\b(slow|slower|decrease|down|low)\b|धीरे|कम|ನಿಧಾನ|ಕಡಿಮೆ/i.test(text)) {
      return { type: 'ADJUST_SPEED', delta: -0.2 };
    }
    if (/\b(normal|default|standard|reset)\b|सामान्य/i.test(text)) {
      return { type: 'SET_SPEED', rate: 1.1 };
    }
  }

  // 6. Feedback / Verbosity Mode
  if (/\b(voice only|only voice|disable sonar|sonar off|mute sonar)\b|सिर्फ आवाज|केवल आवाज/i.test(text)) {
    return { type: 'SET_VERBOSITY', mode: 'VOICE_ONLY' };
  }
  if (/\b(sonar only|only sonar|beeps only|mute voice)\b|सिर्फ सोनार|केवल सोनार/i.test(text)) {
    return { type: 'SET_VERBOSITY', mode: 'SONAR_ONLY' };
  }
  if (/\b(emergency only|emergency mode|minimal alerts)\b/i.test(text)) {
    return { type: 'SET_VERBOSITY', mode: 'EMERGENCY_ONLY' };
  }
  if (/\b(full audio|full mode|voice and sonar|all audio|both audio)\b|फुल मोड/i.test(text)) {
    return { type: 'SET_VERBOSITY', mode: 'FULL' };
  }

  // 7. Vibration / Haptics Intensity
  if (/\b(vibration|vibrate|haptic|haptics)\b|वाइब्रेशन|कंपन|ಕಂಪನ/i.test(text)) {
    if (/\b(off|disable|none|mute|stop)\b|बंद|ಆಫ್/i.test(text)) return { type: 'SET_HAPTICS', intensity: 'OFF' };
    if (/\b(low|soft|mild|weak)\b|कम|ಕಡಿಮೆ/i.test(text)) return { type: 'SET_HAPTICS', intensity: 'LOW' };
    if (/\b(high|strong|max|heavy)\b|तेज|ज्यादा|ಹೆಚ್ಚು/i.test(text)) return { type: 'SET_HAPTICS', intensity: 'HIGH' };
    return { type: 'SET_HAPTICS', intensity: 'NORMAL' };
  }

  // 8. Camera Lens FOV Preset
  if (/\b(wide angle|wide lens|wide camera)\b/i.test(text)) {
    return { type: 'SET_CAMERA_PRESET', preset: 'Wide Angle Camera' };
  }
  if (/\b(narrow lens|telephoto|narrow camera)\b/i.test(text)) {
    return { type: 'SET_CAMERA_PRESET', preset: 'Narrow / Telephoto Camera' };
  }
  if (/\b(standard lens|default lens|standard camera|normal lens)\b/i.test(text)) {
    return { type: 'SET_CAMERA_PRESET', preset: 'Standard Smartphone (Default)' };
  }

  // 9. Detection Confidence Gate & Far Distance Sensitivity
  if (/\b(confidence|sensitivity|threshold|distance mode|far distance|detection gate)\b/i.test(text)) {
    const num = extractFirstNumber(text);
    if (num !== null) {
      const normalized = num > 1 ? num / 100 : num;
      return { type: 'SET_CONFIDENCE', threshold: Math.max(0.30, Math.min(0.80, normalized)) };
    }
    if (/\b(high|increase|more|far|distant|sensitive)\b/i.test(text)) {
      return { type: 'ADJUST_CONFIDENCE', delta: -0.1 }; // lower confidence gate = detect farther objects
    }
    if (/\b(low|decrease|less|strict|near)\b/i.test(text)) {
      return { type: 'ADJUST_CONFIDENCE', delta: 0.1 };
    }
  }

  // 10. Clear Path Announcement Interval
  if (/\b(clear path|interval|ambient|every \d+)\b/i.test(text)) {
    const num = extractFirstNumber(text);
    if (num !== null) {
      return { type: 'SET_AMBIENT_INTERVAL', seconds: Math.max(10, Math.min(60, Math.round(num))) };
    }
  }

  // 11. Target Finder Mode
  if (/\b(stop finding|cancel target|target off|clear target)\b/i.test(text)) {
    return { type: 'STOP_FIND_TARGET' };
  }
  if (/\b(find|seek|locate|search for|look for|where is)\b|ढूंढ|खोज|ಹುಡುಕಿ/i.test(text)) {
    for (const [target, pattern] of TARGET_PATTERNS) {
      if (pattern.test(text)) {
        return { type: 'SET_FIND_TARGET', target, activate: true };
      }
    }
  }

  // 12. Theme / Color & Debug Overlay
  if (/\b(dark mode|dark theme|black mode|night mode)\b|डार्क मोड/i.test(text)) {
    return { type: 'SET_THEME', theme: 'dark' };
  }
  if (/\b(light mode|light theme|white mode|day mode)\b|लाइट मोड/i.test(text)) {
    return { type: 'SET_THEME', theme: 'light' };
  }
  if (/\b(debug|bounding box|boxes|zones)\b/i.test(text)) {
    const enable = !/\b(off|hide|disable)\b/i.test(text);
    return { type: 'SET_DEBUG_OVERLAY', enabled: enable };
  }

  // 13. Voice Engine & Curb Guard
  if (/\b(sarvam|cloud voice|premium voice)\b/i.test(text)) {
    return { type: 'SET_VOICE_ENGINE', mode: 'SARVAM_CLOUD' };
  }
  if (/\b(offline voice|hybrid voice|local voice)\b/i.test(text)) {
    return { type: 'SET_VOICE_ENGINE', mode: 'HYBRID_INDIC' };
  }
  if (/\b(curb|step|drop off|stairs guard)\b/i.test(text) && /\b(on|off|enable|disable)\b/i.test(text)) {
    const enabled = !/\b(off|disable)\b/i.test(text);
    return { type: 'SET_CURB_GUARD', enabled };
  }

  // 14. Settings Panel Open / Close
  if (/\b(open settings|settings|preferences|options)\b|सेटिंग्स|ಸೆಟ್ಟಿಂಗ್ಸ್/i.test(text)) {
    if (/\b(close|exit|hide|back)\b|बंद|ಮುಚ್ಚಿ/i.test(text)) {
      return { type: 'SETTINGS_MODAL', open: false };
    }
    return { type: 'SETTINGS_MODAL', open: true };
  }
  if (/\b(close settings|exit settings)\b/i.test(text)) {
    return { type: 'SETTINGS_MODAL', open: false };
  }

  // 15. Flashlight / Torch
  if (/\b(torch|flashlight|flash)\b|टॉर्च|फ्लैश|ಫ್ಲ್ಯಾಶ್|ಟಾರ್ಚ್/i.test(text)) {
    if (/\b(off|stop|close|disable)\b|बंद|ಆಫ್/i.test(text)) return { type: 'TORCH', state: 'off' };
    if (/\b(on|start|open|enable)\b|चालू|जलाओ|ಆನ್/i.test(text)) return { type: 'TORCH', state: 'on' };
    return { type: 'TORCH', state: 'toggle' };
  }

  // 16. Status / Repeat
  if (/\b(repeat|say again|last alert|what happened)\b|दोहराओ|फिर बोलो|ಮತ್ತೆ ಹೇಳಿ/i.test(text)) {
    return { type: 'REPEAT_SUMMARY' };
  }
  if (/\b(status|battery|fps|report|condition)\b|बैटरी|स्थिति|ಬ್ಯಾಟರಿ/i.test(text)) {
    return { type: 'ANNOUNCE_STATUS' };
  }

  // 17. Assistive Tools (Describe, Text/OCR, Currency, Barcode/QR, Color, Light Tone)
  if (/\b(color|colour|shade)\b|रंग|ಬಣ್ಣ/i.test(text)) {
    return { type: 'CHECK_COLOR' };
  }
  if (/\b(barcode|qr|upi|scan code)\b|बारकोड|क्यूआर|ಕ್ಯೂಆರ್/i.test(text)) {
    return { type: 'SCAN_BARCODE' };
  }
  if (/\b(currency|banknote|money|rupee|rupees|cash|bill|note)\b|नोट|रुपय|पैसे|ನೋಟು/i.test(text)) {
    return { type: 'READ_CURRENCY' };
  }
  if (/\b(read text|text reader|ocr|read sign|read this)\b|टेक्स्ट|पढ़ो|ಪಠ್ಯ|ಓದು/i.test(text)) {
    if (/\b(off|stop|close)\b|बंद|ಆಫ್/i.test(text)) return { type: 'READ_TEXT', action: 'off' };
    if (/\b(on|start|open)\b|चालू|ಆನ್/i.test(text)) return { type: 'READ_TEXT', action: 'on' };
    return { type: 'READ_TEXT', action: 'toggle' };
  }
  if (/\b(light detector|light tone|brightness|room light)\b|रोशनी|लाइट टोन|ಬೆಳಕು/i.test(text)) {
    if (/\b(off|stop|close)\b|बंद|ಆಫ್/i.test(text)) return { type: 'LIGHT_DETECTOR', action: 'off' };
    if (/\b(on|start|open)\b|चालू|ಆನ್/i.test(text)) return { type: 'LIGHT_DETECTOR', action: 'on' };
    return { type: 'LIGHT_DETECTOR', action: 'toggle' };
  }
  if (/\b(describe|scene|ahead|around me|google ai|google lens|narrator|what do you see|what is this)\b|दृश्य|आसपास|सामने क्या है|ಮುಂದೆ ಏನಿದೆ/i.test(text)) {
    return { type: 'DESCRIBE_SCENE' };
  }

  // 18. Short "stop" or "help" fallback
  if (lower === 'stop' || lower === 'halt' || lower === 'wait') {
    return { type: 'SCANNING', state: 'pause' };
  }
  if (lower === 'help' || lower === 'commands') {
    return { type: 'VOICE_HELP' };
  }

  // 19. Otherwise treat longer natural sentences as conversational Scene Follow-up Question
  if (text.split(/\s+/).length >= 2) {
    return { type: 'FOLLOW_UP_QUESTION', question: text };
  }

  return null;
}
