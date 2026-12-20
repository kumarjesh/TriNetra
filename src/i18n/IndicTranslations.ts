// ============================================================
// TriNetra — Indic Language Translations & Localization
// ============================================================
// High-priority pedestrian navigation phrases and natural language
// hazard alerts for Indic languages (Hindi, Tamil, Telugu, Bengali, Marathi).

import type { SupportedLanguage, Zone, ProximityBand, AlertPriority, TrackedObject } from '../types';

export type { SupportedLanguage };

export interface LanguageMeta {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  bcp47: string;
  sarvamCode: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', sarvamCode: 'hi-IN' },
  { code: 'en', name: 'English', nativeName: 'English', bcp47: 'en-US', sarvamCode: 'en-IN' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN', sarvamCode: 'kn-IN' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', sarvamCode: 'ta-IN' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN', sarvamCode: 'te-IN' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-IN', sarvamCode: 'bn-IN' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', bcp47: 'mr-IN', sarvamCode: 'mr-IN' },
];

export function getLanguageMeta(lang: SupportedLanguage): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];
}

/** Dictionary of pedestrian obstacle translations */
export const OBSTACLE_NAMES: Record<SupportedLanguage, Record<string, string>> = {
  hi: {
    person: 'व्यक्ति',
    car: 'गाड़ी',
    truck: 'ट्रक',
    bus: 'बस',
    motorcycle: 'मोटरसाइकिल',
    bicycle: 'साइकिल',
    dog: 'कुत्ता',
    cat: 'बिल्ली',
    chair: 'कुर्सी',
    bench: 'बेंच',
    table: 'मेज',
    'dining table': 'मेज',
    couch: 'सोफा',
    bed: 'बिस्तर',
    'potted plant': 'गमला',
    'fire hydrant': 'फायर हाइड्रेंट',
    'stop sign': 'स्टॉप साइन',
    'traffic light': 'ट्रैफिक लाइट',
    stairs: 'सीढ़ियाँ',
    door: 'दरवाज़ा',
    backpack: 'बैग',
    suitcase: 'सूटकेस',
    umbrella: 'छाता',
    pole: 'खंभा',
    obstacle: 'रुकावट',
    vehicle: 'वाहन',
  },
  en: {
    person: 'Person',
    car: 'Car',
    truck: 'Truck',
    bus: 'Bus',
    motorcycle: 'Motorcycle',
    bicycle: 'Bicycle',
    dog: 'Dog',
    cat: 'Cat',
    chair: 'Chair',
    bench: 'Bench',
    table: 'Table',
    'dining table': 'Table',
    couch: 'Couch',
    bed: 'Bed',
    'potted plant': 'Plant',
    'fire hydrant': 'Fire hydrant',
    'stop sign': 'Stop sign',
    'traffic light': 'Traffic light',
    stairs: 'Stairs',
    door: 'Door',
    backpack: 'Backpack',
    suitcase: 'Suitcase',
    umbrella: 'Umbrella',
    pole: 'Pole',
    obstacle: 'Obstacle',
    vehicle: 'Vehicle',
  },
  ta: {
    person: 'நபர்',
    car: 'கார்',
    truck: 'லாரி',
    bus: 'பஸ்',
    motorcycle: 'மோட்டார் சைக்கிள்',
    bicycle: 'சைக்கிள்',
    dog: 'நாய்',
    cat: 'பூனை',
    chair: 'நாற்காலி',
    bench: 'பெஞ்ச்',
    table: 'மேஜை',
    stairs: 'படிகள்',
    door: 'கதவு',
    obstacle: 'தடை',
    vehicle: 'வாகனம்',
  },
  te: {
    person: 'వ్యక్తి',
    car: 'కారు',
    truck: 'ట్రక్కు',
    bus: 'బస్సు',
    motorcycle: 'మోటార్ సైకిల్',
    bicycle: 'సైకిల్',
    dog: 'కుక్క',
    cat: 'పిల్లి',
    chair: 'కుర్చీ',
    bench: 'బెంచ్',
    table: 'బల్ల',
    stairs: 'మెట్లు',
    door: 'తలుపు',
    obstacle: 'అడ్డంకి',
    vehicle: 'వాహనం',
  },
  bn: {
    person: 'ব্যক্তি',
    car: 'গাড়ি',
    truck: 'ট্রাক',
    bus: 'বাস',
    motorcycle: 'মোটরসাইকেল',
    bicycle: 'সাইকেল',
    dog: 'কুকুর',
    cat: 'বিড়াল',
    chair: 'চেয়ার',
    bench: 'বেঞ্চ',
    table: 'টেবিল',
    stairs: 'সিঁড়ি',
    door: 'দরজা',
    obstacle: 'বাধা',
    vehicle: 'যানবাহন',
  },
  mr: {
    person: 'व्यक्ती',
    car: 'गाडी',
    truck: 'ट्रक',
    bus: 'बस',
    motorcycle: 'मोटारसायकल',
    bicycle: 'सायकल',
    dog: 'कुत्रा',
    cat: 'मांजर',
    chair: 'खुर्ची',
    bench: 'बाक',
    table: 'मेज',
    stairs: 'जिना',
    door: 'दरवाजा',
    obstacle: 'अडथळा',
    vehicle: 'वाहन',
  },
  kn: {
    person: 'ವ್ಯಕ್ತಿ',
    car: 'ಕಾರು',
    truck: 'ಟ್ರಕ್',
    bus: 'ಬಸ್',
    motorcycle: 'ಮೋಟಾರ್ ಸೈಕಲ್',
    bicycle: 'ಸೈಕಲ್',
    dog: 'ನಾಯಿ',
    cat: 'ಬೆಕ್ಕು',
    chair: 'ಕುರ್ಚಿ',
    bench: 'ಬೆಂಚ್',
    table: 'ಮೇಜು',
    'dining table': 'ಊಟದ ಮೇಜು',
    couch: 'ಸೋಫಾ',
    bed: 'ಹಾಸಿಗೆ',
    'potted plant': 'ಗಿಡ',
    'fire hydrant': 'ಫೈರ್ ಹೈಡ್ರೆಂಟ್',
    'stop sign': 'ಸ್ಟಾಪ್ ಚಿಹ್ನೆ',
    'traffic light': 'ಟ್ರಾಫಿಕ್ ಸಿಗ್ನಲ್',
    stairs: 'ಮೆಟ್ಟಿಲುಗಳು',
    door: 'ಬಾಗಿಲು',
    backpack: 'ಬ್ಯಾಗ್',
    suitcase: 'ಸೂಟ್‌ಕೇಸ್',
    umbrella: 'ಛತ್ರಿ',
    pole: 'ಕಂಬ',
    obstacle: 'ಅಡಚಣೆ',
    vehicle: 'ವಾಹನ',
  },
};

/** Directional zone labels */
export const DIRECTION_LABELS: Record<SupportedLanguage, Record<Zone, string>> = {
  hi: {
    left: 'बाईं ओर',
    center: 'सामने',
    right: 'दाईं ओर',
  },
  en: {
    left: 'on your left',
    center: 'ahead',
    right: 'on your right',
  },
  ta: {
    left: 'இடதுபுறம்',
    center: 'நேரே',
    right: 'வலதுபுறம்',
  },
  te: {
    left: 'ఎడమవైపు',
    center: 'ముందు',
    right: 'కుడివైపు',
  },
  bn: {
    left: 'বাঁদিকে',
    center: 'সামনে',
    right: 'ডানদিকে',
  },
  mr: {
    left: 'डाव्या बाजूला',
    center: 'समोर',
    right: 'उजव्या बाजूला',
  },
  kn: {
    left: 'ಎಡಭಾಗದಲ್ಲಿ',
    center: 'ಮುಂದೆ',
    right: 'ಬಲಭಾಗದಲ್ಲಿ',
  },
};

/** Proximity degree labels */
export const PROXIMITY_LABELS_INDIC: Record<SupportedLanguage, Record<ProximityBand, string>> = {
  hi: {
    CRITICAL: 'बहुत पास',
    WARNING: 'पास',
    BACKGROUND: 'आगे',
  },
  en: {
    CRITICAL: 'very close',
    WARNING: 'close',
    BACKGROUND: 'ahead',
  },
  kn: {
    CRITICAL: 'ತುಂಬಾ ಹತ್ತಿರ',
    WARNING: 'ಹತ್ತಿರ',
    BACKGROUND: 'ಮುಂದೆ',
  },
  ta: {
    CRITICAL: 'மிக அருகில்',
    WARNING: 'அருகில்',
    BACKGROUND: 'முன்னே',
  },
  te: {
    CRITICAL: 'చాలా దగ్గరగా',
    WARNING: 'దగ్గరగా',
    BACKGROUND: 'ముందు',
  },
  bn: {
    CRITICAL: 'খুব কাছে',
    WARNING: 'কাছে',
    BACKGROUND: 'সামনে',
  },
  mr: {
    CRITICAL: 'खूप जवळ',
    WARNING: 'जवळ',
    BACKGROUND: 'पुढे',
  },
};

/** Target Finder localized item labels */
export const TARGET_LABELS: Record<SupportedLanguage, Record<string, string>> = {
  hi: {
    door: 'दरवाज़ा',
    chair: 'कुर्सी',
    stairs: 'सीढ़ियाँ',
    elevator: 'लिफ्ट',
    crosswalk: 'ज़ेबरा क्रॉसिंग',
    person: 'व्यक्ति',
    'trash can': 'कूड़ेदान',
  },
  en: {
    door: 'door',
    chair: 'chair',
    stairs: 'stairs',
    elevator: 'elevator',
    crosswalk: 'crosswalk',
    person: 'person',
    'trash can': 'trash can',
  },
  kn: {
    door: 'ಬಾಗಿಲು',
    chair: 'ಕುರ್ಚಿ',
    stairs: 'ಮೆಟ್ಟಿಲುಗಳು',
    elevator: 'ಲಿಫ್ಟ್',
    crosswalk: 'ಜೀಬ್ರಾ ಕ್ರಾಸಿಂಗ್',
    person: 'ವ್ಯಕ್ತಿ',
    'trash can': 'ಕಸದ ಬುಟ್ಟಿ',
  },
  ta: {
    door: 'கதவு',
    chair: 'நாற்காலி',
    stairs: 'படிகள்',
    elevator: 'லிப்ட்',
    crosswalk: 'கடக்கும் பாதை',
    person: 'நபர்',
    'trash can': 'குப்பைத் தொட்டி',
  },
  te: {
    door: 'తలుపు',
    chair: 'కుర్చీ',
    stairs: 'మెట్లు',
    elevator: 'లిఫ్ట్',
    crosswalk: 'జీబ్రా క్రాసింగ్',
    person: 'వ్యక్తి',
    'trash can': 'చెత్త డబ్బా',
  },
  bn: {
    door: 'দরজা',
    chair: 'চেয়ার',
    stairs: 'সিঁড়ি',
    elevator: 'লিফট',
    crosswalk: 'জেব্রা ক্রসিং',
    person: 'ব্যক্তি',
    'trash can': 'ডাস্টবিন',
  },
  mr: {
    door: 'दरवाजा',
    chair: 'खुर्ची',
    stairs: 'जिना',
    elevator: 'लिफ्ट',
    crosswalk: 'झेब्रा क्रॉसिंग',
    person: 'व्यक्ती',
    'trash can': 'कचराकुंडी',
  },
};

/** Spoken color labels for ColorDetectorEngine */
export const COLOR_LABELS: Record<SupportedLanguage, Record<string, string>> = {
  hi: {
    black: 'काला',
    white: 'सफ़ेद',
    gray: 'स्लेटी',
    red: 'लाल',
    orange: 'नारंगी',
    yellow: 'पीला',
    green: 'हरा',
    blue: 'नीला',
    purple: 'बैंगनी',
    pink: 'गुलाबी',
    brown: 'भूरा',
    light: 'हल्का',
    dark: 'गहरा',
  },
  en: {
    black: 'black',
    white: 'white',
    gray: 'gray',
    red: 'red',
    orange: 'orange',
    yellow: 'yellow',
    green: 'green',
    blue: 'blue',
    purple: 'purple',
    pink: 'pink',
    brown: 'brown',
    light: 'light',
    dark: 'dark',
  },
  kn: {
    black: 'ಕಪ್ಪು',
    white: 'ಬಿಳಿ',
    gray: 'ಬೂದು',
    red: 'ಕೆಂಪು',
    orange: 'ಕಿತ್ತಳೆ',
    yellow: 'ಹಳದಿ',
    green: 'ಹಸಿರು',
    blue: 'ನೀಲಿ',
    purple: 'ನೇರಳೆ',
    pink: 'ಗುಲಾಬಿ',
    brown: 'ಕಂದು',
    light: 'ತಿಳಿ',
    dark: 'ಗಾಢ',
  },
  ta: {
    black: 'கருப்பு',
    white: 'வெள்ளை',
    gray: 'சாம்பல்',
    red: 'சிவப்பு',
    orange: 'ஆரஞ்சு',
    yellow: 'மஞ்சள்',
    green: 'பச்சை',
    blue: 'நீலம்',
    purple: 'ஊதா',
    pink: 'இளஞ்சிவப்பு',
    brown: 'பழுப்பு',
    light: 'இளம்',
    dark: 'அடர்',
  },
  te: {
    black: 'నలుపు',
    white: 'తెలుపు',
    gray: 'బూడిద',
    red: 'ఎరుపు',
    orange: 'నారింజ',
    yellow: 'పసుపు',
    green: 'ఆకుపచ్చ',
    blue: 'నీలం',
    purple: 'ఊదా',
    pink: 'గులాబీ',
    brown: 'గోధుమ',
    light: 'లేత',
    dark: 'ముదురు',
  },
  bn: {
    black: 'কালো',
    white: 'সাদা',
    gray: 'ধূসর',
    red: 'লাল',
    orange: 'কমলা',
    yellow: 'হলুদ',
    green: 'সবুজ',
    blue: 'নীল',
    purple: 'বেগুনি',
    pink: 'গোলাপি',
    brown: 'বাদামী',
    light: 'হালকা',
    dark: 'গাঢ়',
  },
  mr: {
    black: 'काळा',
    white: 'पांढरा',
    gray: 'राखाडी',
    red: 'लाल',
    orange: 'केशरी',
    yellow: 'पिवळा',
    green: 'हिरवा',
    blue: 'निळा',
    purple: 'जांभळा',
    pink: 'गुलाबी',
    brown: 'तपकिरी',
    light: 'फिकट',
    dark: 'गडद',
  },
};

/** General Navigation Phrases */
export const PHRASES: Record<SupportedLanguage, Record<string, string>> = {
  hi: {
    stop: 'रुकिए!',
    caution: 'सावधान!',
    clear: 'रास्ता साफ़ है।',
    scanning_active: 'स्कैनिंग चालू है।',
    scanning_paused: 'स्कैनिंग रुक गई है।',
    trinetra_active: 'त्रिनेत्र सक्रिय है। स्कैनिंग शुरू हो गई है।',
    emergency_pause: 'त्रिनेत्र आपातकालीन विराम। फिर से शुरू करने के लिए स्क्रीन पर टैप करें।',
    flashlight_on: 'फ्लैशलाइट चालू की गई।',
    flashlight_off: 'फ्लैशलाइट बंद की गई।',
    language_switched: 'भाषा बदलकर हिन्दी कर दी गई है।',
    approaching: 'आ रहा है',
    settings_opened: 'सेटिंग्स खुल गई हैं।',
    settings_closed: 'सेटिंग्स बंद कर दी गई हैं।',
    dark_mode: 'डार्क मोड चालू किया गया।',
    light_mode: 'लाइट मोड चालू किया गया।',
    mode_full: 'फुल ऑडियो और सोनार मोड।',
    mode_voice: 'केवल आवाज़ मोड।',
    mode_sonar: 'केवल सोनार मोड।',
    mode_emergency: 'केवल आपातकालीन मोड।',
    analyzing_scene: 'आसपास का दृश्य समझा जा रहा है...',
    scene_failed: 'दृश्य विवरण विफल रहा। कृपया इंटरनेट जांचें।',
    reading_text: 'टेक्स्ट पढ़ा जा रहा है...',
    text_reader_on: 'टेक्स्ट रीडर चालू है। कैमरे को साइनबोर्ड की तरफ रखें।',
    text_reader_off: 'टेक्स्ट रीडर बंद।',
    reading_currency: 'नोट की पहचान की जा रही है...',
    currency_failed: 'नोट पहचानने में समस्या हुई। इंटरनेट जांचें।',
    light_tone_on: 'लाइट डिटेक्टर चालू। रोशनी के पास आवाज़ तेज़ होगी।',
    light_tone_off: 'लाइट डिटेक्टर बंद।',
    camera_not_ready: 'कैमरा अभी तैयार नहीं है।',
    camera_unclear: 'कैमरा साफ नहीं दिख रहा। सावधानी से आगे बढ़ें।',
    safety_briefing: 'त्रिनेत्र में आपका स्वागत है। यह केवल सहायता के लिए है और सफेद छड़ी या गाइड डॉग की जगह नहीं लेता। आगे बढ़ने के लिए स्क्रीन पर कहीं भी टैप करें।',
    safety_acknowledged: 'सुरक्षा सूचना स्वीकृत। त्रिनेत्र सक्रिय है।',
    listening_command: 'कमांड सुन रहा हूँ, बोलिए।',
    microphone_denied: 'माइक्रोफोन की अनुमति नहीं है। कृपया ब्राउज़र सेटिंग में माइक चालू करें।',
    voice_no_speech: 'कोई आवाज़ सुनाई नहीं दी। माइक के पास साफ़ बोलें।',
    voice_unavailable: 'इस ब्राउज़र में वॉइस कमांड उपलब्ध नहीं है। एक या दो उंगलियों के जेस्चर का उपयोग करें।',
    command_not_understood: 'कमांड समझ नहीं आया। बोलें: स्पीड बढ़ाओ, भाषा बदलो, दृश्य बताओ, या मदद।',
    voice_help: 'आप बोल सकते हैं: स्पीड 1.2 करो, भाषा कन्नड़ करो, टॉर्च चालू करो, दृश्य बताओ, नोट पहचानो, दरवाज़ा ढूंढो, या इमरजेंसी रोकें।',
    step_warning: 'सावधान! सामने जमीन या सीढ़ी में अचानक बदलाव दिख रहा है।',
    curb_guard_on: 'फर्श और सीढ़ी चेतावनी चालू की गई।',
    curb_guard_off: 'फर्श और सीढ़ी चेतावनी बंद की गई।',
    qr_not_found: 'कोई क्यूआर कोड या बारकोड नहीं मिला।',
    target_not_found: 'अभी लक्षित वस्तु दिखाई नहीं दी। कैमरा धीरे घुमाएं।',
    no_recent_scene: 'पहले दो उंगलियों से टैप करके दृश्य समझें, फिर सवाल पूछें।',
    sos_triggered: 'आपातकालीन स्थान तैयार है।',
  },
  en: {
    stop: 'Stop!',
    caution: 'Caution!',
    clear: 'No immediate hazards detected.',
    scanning_active: 'Scanning active.',
    scanning_paused: 'Scanning paused.',
    trinetra_active: 'TriNetra active. Scanning started.',
    emergency_pause: 'TriNetra emergency pause. Tap screen to resume.',
    flashlight_on: 'Flashlight enabled.',
    flashlight_off: 'Flashlight turned off.',
    language_switched: 'Language changed to English.',
    approaching: 'approaching',
    settings_opened: 'Settings opened.',
    settings_closed: 'Settings closed.',
    dark_mode: 'Dark mode enabled.',
    light_mode: 'Light mode enabled.',
    mode_full: 'Full audio and sonar mode.',
    mode_voice: 'Voice only mode.',
    mode_sonar: 'Sonar only mode.',
    mode_emergency: 'Emergency only mode.',
    analyzing_scene: 'Analyzing scene with AI...',
    scene_failed: 'Scene description failed. Please check internet connection.',
    reading_text: 'Reading text...',
    text_reader_on: 'Text reading mode active. Point camera at signs or text.',
    text_reader_off: 'Text reading mode off.',
    reading_currency: 'Reading currency banknote...',
    currency_failed: 'Currency reading failed. Please check internet connection.',
    light_tone_on: 'Light detector active. Pitch rises near light sources.',
    light_tone_off: 'Light tone off.',
    camera_not_ready: 'Camera is not ready yet.',
    camera_unclear: 'Camera view unclear. Proceed with caution.',
    safety_briefing: 'Welcome to TriNetra. This app is an awareness aid only and does not replace a white cane or guide dog. It cannot reliably detect all drop-offs, stairs, potholes, or glass. Tap anywhere on screen to acknowledge and begin.',
    safety_acknowledged: 'Safety acknowledged. TriNetra active.',
    listening_command: 'Listening for command.',
    microphone_denied: 'Microphone permission denied. Please enable microphone access in browser settings.',
    voice_no_speech: 'I did not hear anything. Hold one finger or tap Voice and speak clearly.',
    voice_unavailable: 'Voice recognition is unavailable right now. Please use touch gestures.',
    command_not_understood: 'Command not recognized. Say speed 1.2, switch to Kannada, describe scene, or help.',
    voice_help: 'You can say: speed 1.2, switch language to Kannada, flashlight on, describe scene, read text, find door, vibration high, or emergency stop.',
    step_warning: 'Caution! Possible floor change or step ahead.',
    curb_guard_on: 'Curb and step guard enabled.',
    curb_guard_off: 'Curb and step guard disabled.',
    qr_not_found: 'No QR code or barcode detected.',
    target_not_found: 'Target not seen yet. Pan the camera slowly.',
    no_recent_scene: 'First capture a scene with a two-finger tap, then ask a follow-up question.',
    sos_triggered: 'Emergency location ready.',
  },
  ta: {
    stop: 'நில்லுங்கள்!',
    caution: 'கவனம்!',
    clear: 'பாதை தெளிவாக உள்ளது.',
    scanning_active: 'ஸ்கேனிங் இயக்கத்தில் உள்ளது.',
    scanning_paused: 'ஸ்கேனிங் இடைநிறுத்தப்பட்டது.',
    trinetra_active: 'திரிநேத்ரா செயலில் உள்ளது. ஸ்கேனிங் தொடங்கியது.',
    emergency_pause: 'அவசர இடைநிறுத்தம். தொடர திரையைத் தட்டவும்.',
    flashlight_on: 'ஃபிளாஷ்லைட் ஆன்.',
    flashlight_off: 'ஃபிளாஷ்லைட் ஆஃப்.',
    language_switched: 'மொழி தமிழாக மாற்றப்பட்டது.',
    approaching: 'வருகிறது',
    settings_opened: 'அமைப்புகள் திறக்கப்பட்டது.',
    settings_closed: 'அமைப்புகள் மூடப்பட்டது.',
    dark_mode: 'டார்க் மோட் இயக்கப்பட்டது.',
    light_mode: 'லைட் மோட் இயக்கப்பட்டது.',
    mode_full: 'முழு ஒலி மற்றும் சோனார் பயன்முறை.',
    mode_voice: 'குரல் மட்டும் பயன்முறை.',
    mode_sonar: 'சோனார் மட்டும் பயன்முறை.',
    mode_emergency: 'அவசர பயன்முறை மட்டும்.',
    analyzing_scene: 'காட்சி ஆய்வு செய்யப்படுகிறது...',
    scene_failed: 'காட்சி விவரிப்பு தோல்வியடைந்தது. இணையத்தைச் சரிபார்க்கவும்.',
    reading_text: 'எழுத்துப் படிக்கப்படுகிறது...',
    text_reader_on: 'எழுத்து வாசிப்பு பயன்முறை இயக்கப்பட்டது.',
    text_reader_off: 'எழுத்து வாசிப்பு நிறுத்தப்பட்டது.',
    reading_currency: 'ரூபாய் நோட்டு அடையாளம் காணப்படுகிறது...',
    currency_failed: 'நோட்டு படிக்க முடியவில்லை. இணையத்தைச் சரிபார்க்கவும்.',
    light_tone_on: 'ஒளி உணர்வி இயக்கப்பட்டது.',
    light_tone_off: 'ஒளி உணர்வி நிறுத்தப்பட்டது.',
    camera_not_ready: 'கேமரா இன்னும் தயாராகவில்லை.',
    camera_unclear: 'கேமரா தெளிவாக இல்லை. கவனமாகச் செல்லவும்.',
    safety_briefing: 'திரிநேத்ராவிற்கு வரவேற்கிறோம். இது வெள்ளைக்கோலுக்கு மாற்றல்ல. தொடர திரையில் எங்கும் தட்டவும்.',
    safety_acknowledged: 'பாதுகாப்பு உறுதிப்படுத்தப்பட்டது. திரிநேத்ரா செயலில் உள்ளது.',
    listening_command: 'கட்டளை கேட்கிறேன், பேசுங்கள்.',
    microphone_denied: 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. உலாவி அமைப்புகளில் மைக்கை இயக்கவும்.',
    voice_no_speech: 'குரல் எதுவும் கேட்கவில்லை. தெளிவாகப் பேசுங்கள்.',
    voice_unavailable: 'ஆஃப்லைனில் குரல் கட்டளை கிடைக்கவில்லை. தொடு சைகைகளைப் பயன்படுத்தவும்.',
    command_not_understood: 'கட்டளை புரியவில்லை. வேகம், மொழி, அல்லது உதவி என்று சொல்லவும்.',
    voice_help: 'வேகம் 1.2, கன்னடம் மாற்று, ஃபிளாஷ்லைட் ஆன், காட்சி விவரி, அல்லது நிறுத்து என சொல்லலாம்.',
    step_warning: 'கவனம்! முன்னால் படிக்கட்டு அல்லது தரை மாற்றம் இருக்கலாம்.',
    curb_guard_on: 'படிக்கட்டு எச்சரிக்கை இயக்கப்பட்டது.',
    curb_guard_off: 'படிக்கட்டு எச்சரிக்கை நிறுத்தப்பட்டது.',
    qr_not_found: 'கியூஆர் அல்லது பார்கோடு எதுவும் இல்லை.',
    target_not_found: 'இலக்கு இன்னும் தெரியவில்லை. கேமராவை மெதுவாகத் திருப்பவும்.',
    no_recent_scene: 'முதலில் இரண்டு விரலால் தட்டி காட்சியைப் பதிவு செய்யவும்.',
    sos_triggered: 'அவசர இருப்பிடம் தயார்.',
  },
  te: {
    stop: 'ఆగండి!',
    caution: 'జాగ్రత్త!',
    clear: 'దారి స్పష్టంగా ఉంది.',
    scanning_active: 'స్కానింగ్ ప్రారంభమైంది.',
    scanning_paused: 'స్కానింగ్ నిలిపివేయబడింది.',
    trinetra_active: 'త్రినేత్ర సక్రియమైంది. స్కానింగ్ మొదలైంది.',
    emergency_pause: 'అత్యవసర విరామం. కొనసాగించడానికి స్క్రీన్‌పై నొక్కండి.',
    flashlight_on: 'ఫ్లాష్‌లైట్ ఆన్.',
    flashlight_off: 'ఫ్లాష్‌లైట్ ఆఫ్.',
    language_switched: 'భాష తెలుగుగా మార్చబడింది.',
    approaching: 'వస్తోంది',
    settings_opened: 'సెట్టింగ్స్ తెరవబడ్డాయి.',
    settings_closed: 'సెట్టింగ్స్ మూసివేయబడ్డాయి.',
    dark_mode: 'డార్క్ మోడ్ ఆన్ చేయబడింది.',
    light_mode: 'లైట్ మోడ్ ఆన్ చేయబడింది.',
    mode_full: 'పూర్తి ఆడియో మరియు సోనార్ మోడ్.',
    mode_voice: 'వాయిస్ మాత్రమే మోడ్.',
    mode_sonar: 'సోనార్ మాత్రమే మోడ్.',
    mode_emergency: 'అత్యవసర మోడ్ మాత్రమే.',
    analyzing_scene: 'పరిసరాలను విశ్లేషిస్తున్నాము...',
    scene_failed: 'దృశ్య వివరణ విఫలమైంది. ఇంటర్నెట్ తనిఖీ చేయండి.',
    reading_text: 'అక్షరాలు చదువుతున్నాము...',
    text_reader_on: 'టెక్స్ట్ రీడర్ ఆన్ చేయబడింది.',
    text_reader_off: 'టెక్స్ట్ రీడర్ ఆఫ్ చేయబడింది.',
    reading_currency: 'నోటును గుర్తిస్తున్నాము...',
    currency_failed: 'నోటు చదవడం విఫలమైంది. ఇంటర్నెట్ తనిఖీ చేయండి.',
    light_tone_on: 'లైట్ డిటెక్టర్ ఆన్ చేయబడింది.',
    light_tone_off: 'లైట్ డిటెక్టర్ ఆఫ్ చేయబడింది.',
    camera_not_ready: 'కెమెరా ఇంకా సిద్ధంగా లేదు.',
    camera_unclear: 'కెమెరా స్పష్టంగా లేదు. జాగ్రత్తగా నడవండి.',
    safety_briefing: 'త్రినేత్రకు స్వాగతం. ఇది మీ తెల్ల కర్రకు ప్రత్యామ్నాయం కాదు. కొనసాగించడానికి స్క్రీన్‌పై ఎక్కడైనా నొక్కండి.',
    safety_acknowledged: 'భద్రతా సూచన అంగీకరించబడింది. త్రినేత్ర సక్రియమైంది.',
    listening_command: 'మీ ఆదేశం కోసం వింటున్నాను.',
    microphone_denied: 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. బ్రౌజర్ సెట్టింగ్స్‌లో మైక్ ఆన్ చేయండి.',
    voice_no_speech: 'మాట వినిపించలేదు. మైక్ దగ్గర స్పష్టంగా మాట్లాడండి.',
    voice_unavailable: 'ఆఫ్‌లైన్‌లో వాయిస్ కమాండ్ అందుబాటులో లేదు. టచ్ సంజ్ఞలను ఉపయోగించండి.',
    command_not_understood: 'ఆదేశం అర్థం కాలేదు. వేగం, భాష మార్చు, లేదా సహాయం అని చెప్పండి.',
    voice_help: 'వేగం 1.2, కన్నడ మార్చు, టార్చ్ ఆన్, దృశ్యం చెప్పు, లేదా ఆపు అని చెప్పవచ్చు.',
    step_warning: 'జాగ్రత్త! ముందు మెట్లు లేదా నేల మార్పు ఉండవచ్చు.',
    curb_guard_on: 'మెట్ల హెచ్చరిక ఆన్ చేయబడింది.',
    curb_guard_off: 'మెట్ల హెచ్చరిక ఆఫ్ చేయబడింది.',
    qr_not_found: 'క్యూఆర్ కోడ్ లేదా బార్‌కోడ్ కనిపించలేదు.',
    target_not_found: 'లక్ష్యం ఇంకా కనిపించలేదు. కెమెరాను నెమ్మదిగా తిప్పండి.',
    no_recent_scene: 'ముందు రెండు వేళ్లతో నొక్కి దృశ్యాన్ని చూడండి.',
    sos_triggered: 'అత్యవసర లొకేషన్ సిద్ధంగా ఉంది.',
  },
  bn: {
    stop: 'থামুন!',
    caution: 'সাবধান!',
    clear: 'পথ পরিষ্কার আছে।',
    scanning_active: 'স্ক্যানিং সক্রিয়।',
    scanning_paused: 'স্ক্যানিং থামানো হয়েছে।',
    trinetra_active: 'ত্রিনেত্র সক্রিয়। স্ক্যানিং শুরু হয়েছে।',
    emergency_pause: 'জরুরি বিরতি। আবার শুরু করতে স্ক্রিনে ট্যাপ করুন।',
    flashlight_on: 'ফ্ল্যাশলাইট চালু।',
    flashlight_off: 'ফ্ল্যাশলাইট বন্ধ।',
    language_switched: 'ভাষা বাংলায় পরিবর্তন করা হয়েছে।',
    approaching: 'আসছে',
    settings_opened: 'সেটিংস খোলা হয়েছে।',
    settings_closed: 'সেটিংস বন্ধ করা হয়েছে।',
    dark_mode: 'ডার্ক মোড চালু হয়েছে।',
    light_mode: 'লাইট মোড চালু হয়েছে।',
    mode_full: 'সম্পূর্ণ অডিও এবং সোনার মোড।',
    mode_voice: 'শুধুমাত্র ভয়েস মোড।',
    mode_sonar: 'শুধুমাত্র সোনার মোড।',
    mode_emergency: 'শুধুমাত্র জরুরি মোড।',
    analyzing_scene: 'দৃশ্য বিশ্লেষণ করা হচ্ছে...',
    scene_failed: 'দৃশ্য বর্ণনা ব্যর্থ হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করুন।',
    reading_text: 'লেখা পড়া হচ্ছে...',
    text_reader_on: 'টেক্সট রিডার চালু হয়েছে।',
    text_reader_off: 'টেক্সট রিডার বন্ধ।',
    reading_currency: 'নোট শনাক্ত করা হচ্ছে...',
    currency_failed: 'নোট পড়া ব্যর্থ হয়েছে। ইন্টারনেট পরীক্ষা করুন।',
    light_tone_on: 'লাইট ডিটেক্টর চালু হয়েছে।',
    light_tone_off: 'লাইট ডিটেক্টর বন্ধ।',
    camera_not_ready: 'ক্যামেরা এখনও প্রস্তুত নয়।',
    camera_unclear: 'ক্যামেরার দৃশ্য অস্পষ্ট। সাবধানে এগিয়ে যান।',
    safety_briefing: 'ত্রিনেত্রে স্বাগতম। এটি সাদা ছড়ির বিকল্প নয়। চালিয়ে যেতে স্ক্রিনের যেকোনো জায়গায় ট্যাপ করুন।',
    safety_acknowledged: 'সুরক্ষা নির্দেশ গৃহীত। ত্রিনেত্র সক্রিয়।',
    listening_command: 'বলুন, আমি শুনছি।',
    microphone_denied: 'মাইক্রোফোন অনুমতি দেওয়া হয়নি। অনুগ্রহ করে ব্রাউজার সেটিংস থেকে মাইক চালু করুন।',
    voice_no_speech: 'কোনো কথা শোনা যায়নি। মাইকের কাছে স্পষ্ট করে বলুন।',
    voice_unavailable: 'অফলাইনে ভয়েস কমান্ড উপলব্ধ নয়। টাচ জেসচার ব্যবহার করুন।',
    command_not_understood: 'কমান্ড বুঝতে পারিনি। স্পিড, ভাষা বা সাহায্য বলুন।',
    voice_help: 'বলুন: স্পিড ১.২, কন্নড় ভাষা, টর্চ অন, দৃশ্য বলো, অথবা থামো।',
    step_warning: 'সাবধান! সামনে সিঁড়ি বা রাস্তায় পরিবর্তন থাকতে পারে।',
    curb_guard_on: 'সিঁড়ি সতর্কতা চালু হয়েছে।',
    curb_guard_off: 'সিঁড়ি সতর্কতা বন্ধ।',
    qr_not_found: 'কোনো কিউআর বা বারকোড পাওয়া যায়নি।',
    target_not_found: 'লক্ষ্য এখনও দেখা যায়নি। ধীরে ক্যামেরা ঘোরান।',
    no_recent_scene: 'প্রথমে দুই আঙুলে ট্যাপ করে দৃশ্য দেখুন, তারপর প্রশ্ন করুন।',
    sos_triggered: 'জরুরি অবস্থান প্রস্তুত।',
  },
  mr: {
    stop: 'थांबा!',
    caution: 'सावधान!',
    clear: 'रस्ता मोकळा आहे.',
    scanning_active: 'स्कॅनिंग सुरू आहे.',
    scanning_paused: 'स्कॅनिंग थांबवले आहे.',
    trinetra_active: 'त्रिनेत्र सक्रिय आहे. स्कॅनिंग सुरू झाले.',
    emergency_pause: 'आणीबाणी विराम. पुन्हा सुरू करण्यासाठी स्क्रीनवर टॅप करा.',
    flashlight_on: 'फ्लॅशलाइट सुरू केली.',
    flashlight_off: 'फ्लॅशलाइट बंद केली.',
    language_switched: 'भाषा मराठीत बदलली आहे.',
    approaching: 'येत आहे',
    settings_opened: 'सेटिंग्ज उघडली आहेत.',
    settings_closed: 'सेटिंग्ज बंद केली आहेत.',
    dark_mode: 'डार्क मोड सुरू केला.',
    light_mode: 'लाइट मोड सुरू केला.',
    mode_full: 'पूर्ण ऑडिओ आणि सोनार मोड.',
    mode_voice: 'फक्त आवाज मोड.',
    mode_sonar: 'फक्त सोनार मोड.',
    mode_emergency: 'फक्त आणीबाणी मोड.',
    analyzing_scene: 'परिसराचे विश्लेषण सुरू आहे...',
    scene_failed: 'दृश्य वर्णन अयशस्वी झाले. इंटरनेट तपासा.',
    reading_text: 'मजकूर वाचला जात आहे...',
    text_reader_on: 'टेक्स्ट रीडर सुरू आहे.',
    text_reader_off: 'टेक्स्ट रीडर बंद आहे.',
    reading_currency: 'नोट ओळखली जात आहे...',
    currency_failed: 'नोट ओळखण्यात अडचण आली. इंटरनेट तपासा.',
    light_tone_on: 'लाइट डिटेक्टर सुरू केला.',
    light_tone_off: 'लाइट डिटेक्टर बंद केला.',
    camera_not_ready: 'कॅमेरा अद्याप तयार नाही.',
    camera_unclear: 'कॅमेरा स्पष्ट दिसत नाही. काळजीपूर्वक चाला.',
    safety_briefing: 'त्रिनेत्र मध्ये स्वागत आहे. हे पांढऱ्या काठीला पर्याय नाही. पुढे जाण्यासाठी स्क्रीनवर कोठेही टॅप करा.',
    safety_acknowledged: 'सुरक्षा सूचना मान्य केली. त्रिनेत्र सक्रिय.',
    listening_command: 'आदेश ऐकत आहे, बोला.',
    microphone_denied: 'मायक्रोफोन परवानगी नाकारली आहे. कृपया ब्राउझर सेटिंग्जमध्ये माइक सुरू करा.',
    voice_no_speech: 'आवाज ऐकू आला नाही. कृपया माइकजवळ स्पष्ट बोला.',
    voice_unavailable: 'ऑफलाइन व्हॉइस कमांड उपलब्ध नाही. स्पर्श जेश्चर वापरा.',
    command_not_understood: 'आदेश समजला नाही. स्पीड, भाषा बदला, किंवा मदत असे बोला.',
    voice_help: 'तुम्ही बोलू शकता: स्पीड १.२ करा, कन्नड भाषा निवडा, टॉर्च सुरू करा, किंवा थांबा.',
    step_warning: 'सावधान! पुढे पायरी किंवा जमिनीत बदल असू शकतो.',
    curb_guard_on: 'पायरी व खड्डा इशारा सुरू केला.',
    curb_guard_off: 'पायरी व खड्डा इशारा बंद केला.',
    qr_not_found: 'कोणताही क्यूआर किंवा बारकोड आढळला नाही.',
    target_not_found: 'लक्ष्य अद्याप दिसले नाही. कॅमेरा हळू फिरवा.',
    no_recent_scene: 'आधी दोन बोटांनी टॅप करून दृश्य पहा.',
    sos_triggered: 'आणीबाणीचे ठिकाण तयार आहे.',
  },
  kn: {
    stop: 'ನಿಲ್ಲಿಸಿ!',
    caution: 'ಎಚ್ಚರಿಕೆ!',
    clear: 'ದಾರಿ ಸ್ಪಷ್ಟವಾಗಿದೆ.',
    scanning_active: 'ಸ್ಕ್ಯಾನಿಂಗ್ ಸಕ್ರಿಯವಾಗಿದೆ.',
    scanning_paused: 'ಸ್ಕ್ಯಾನಿಂಗ್ ವಿರಾಮಗೊಳಿಸಲಾಗಿದೆ.',
    trinetra_active: 'ತ್ರಿನೇತ್ರ ಸಕ್ರಿಯವಾಗಿದೆ. ಸ್ಕ್ಯಾನಿಂಗ್ ಪ್ರಾರಂಭವಾಗಿದೆ.',
    emergency_pause: 'ತುರ್ತು ವಿರಾಮ. ಮುಂದುವರಿಸಲು ಪರದೆಯನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ.',
    flashlight_on: 'ಫ್ಲ್ಯಾಶ್‌ಲೈಟ್ ಆನ್ ಮಾಡಲಾಗಿದೆ.',
    flashlight_off: 'ಫ್ಲ್ಯಾಶ್‌ಲೈಟ್ ಆಫ್ ಮಾಡಲಾಗಿದೆ.',
    language_switched: 'ಭಾಷೆಯನ್ನು ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ.',
    approaching: 'ಬರುತ್ತಿದೆ',
    settings_opened: 'ಸೆಟ್ಟಿಂಗ್ಸ್ ತೆರೆಯಲಾಗಿದೆ.',
    settings_closed: 'ಸೆಟ್ಟಿಂಗ್ಸ್ ಮುಚ್ಚಲಾಗಿದೆ.',
    dark_mode: 'ಡಾರ್ಕ್ ಮೋಡ್ ಆನ್ ಮಾಡಲಾಗಿದೆ.',
    light_mode: 'ಲೈಟ್ ಮೋಡ್ ಆನ್ ಮಾಡಲಾಗಿದೆ.',
    mode_full: 'ಪೂರ್ಣ ಆಡಿಯೋ ಮತ್ತು ಸೋನಾರ್ ಮೋಡ್.',
    mode_voice: 'ಧ್ವನಿ ಮಾತ್ರ ಮೋಡ್.',
    mode_sonar: 'ಸೋನಾರ್ ಮಾತ್ರ ಮೋಡ್.',
    mode_emergency: 'ತುರ್ತು ಮಾತ್ರ ಮೋಡ್.',
    analyzing_scene: 'ದೃಶ್ಯವನ್ನು ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...',
    scene_failed: 'ದೃಶ್ಯ ವಿವರಣೆ ವಿಫಲವಾಗಿದೆ. ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ.',
    reading_text: 'ಪಠ್ಯವನ್ನು ಓದಲಾಗುತ್ತಿದೆ...',
    text_reader_on: 'ಪಠ್ಯ ಓದುವ ಮೋಡ್ ಸಕ್ರಿಯವಾಗಿದೆ. ಫಲಕಗಳತ್ತ ಕ್ಯಾಮೆರಾ ಹಿಡಿಯಿರಿ.',
    text_reader_off: 'ಪಠ್ಯ ಓದುವ ಮೋಡ್ ಆಫ್ ಆಗಿದೆ.',
    reading_currency: 'ನೋಟನ್ನು ಗುರುತಿಸಲಾಗುತ್ತಿದೆ...',
    currency_failed: 'ನೋಟು ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ.',
    light_tone_on: 'ಬೆಳಕು ಪತ್ತೆಕಾರಕ ಆನ್ ಆಗಿದೆ. ಬೆಳಕಿನ ಬಳಿ ಶಬ್ದ ಹೆಚ್ಚಾಗುತ್ತದೆ.',
    light_tone_off: 'ಬೆಳಕು ಪತ್ತೆಕಾರಕ ಆಫ್ ಆಗಿದೆ.',
    camera_not_ready: 'ಕ್ಯಾಮೆರಾ ಇನ್ನೂ ಸಿದ್ಧವಾಗಿಲ್ಲ.',
    camera_unclear: 'ಕ್ಯಾಮೆರಾ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಜಾಗರೂಕತೆಯಿಂದ ಮುಂದುವರಿಯಿರಿ.',
    safety_briefing: 'ತ್ರಿನೇತ್ರಕ್ಕೆ ಸ್ವಾಗತ. ಇದು ಕೇವಲ ಸಹಾಯಕ ಸಾಧನವಾಗಿದ್ದು ಬಿಳಿ ಕೋಲಿಗೆ ಬದಲಿಯಲ್ಲ. ಮುಂದುವರಿಸಲು ಪರದೆಯ ಮೇಲೆ ಎಲ್ಲಿಯಾದರೂ ಟ್ಯಾಪ್ ಮಾಡಿ.',
    safety_acknowledged: 'ಸುರಕ್ಷತಾ ಸೂಚನೆ ಅಂಗೀಕರಿಸಲಾಗಿದೆ. ತ್ರಿನೇತ್ರ ಸಕ್ರಿಯವಾಗಿದೆ.',
    listening_command: 'ಆಜ್ಞೆಯನ್ನು ಆಲಿಸುತ್ತಿದ್ದೇನೆ, ಮಾತನಾಡಿ.',
    microphone_denied: 'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಮೈಕ್ ಆನ್ ಮಾಡಿ.',
    voice_no_speech: 'ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮೈಕ್ ಹತ್ತಿರ ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ.',
    voice_unavailable: 'ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಧ್ವನಿ ಆಜ್ಞೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ಪರ್ಶ ಸನ್ನೆಗಳನ್ನು ಬಳಸಿ.',
    command_not_understood: 'ಆಜ್ಞೆ ಅರ್ಥವಾಗಲಿಲ್ಲ. ವೇಗ 1.2, ಭಾಷೆ ಬದಲಾಯಿಸಿ, ದೃಶ್ಯ ವಿವರಿಸಿ, ಅಥವಾ ಸಹಾಯ ಎಂದು ಹೇಳಿ.',
    voice_help: 'ನೀವು ಹೇಳಬಹುದು: ವೇಗ ಹೆಚ್ಚಿಸಿ, ಹಿಂದಿ ಭಾಷೆ, ಟಾರ್ಚ್ ಆನ್, ದೃಶ್ಯ ವಿವರಿಸಿ, ಬಾಗಿಲು ಹುಡುಕಿ, ಅಥವಾ ತುರ್ತು ನಿಲ್ಲಿಸಿ.',
    step_warning: 'ಎಚ್ಚರಿಕೆ! ಮುಂದೆ ನೆಲ ಅಥವಾ ಮೆಟ್ಟಿಲಿನಲ್ಲಿ ಬದಲಾವಣೆ ಕಾಣುತ್ತಿದೆ.',
    curb_guard_on: 'ಮೆಟ್ಟಿಲು ಮತ್ತು ತಗ್ಗು ಎಚ್ಚರಿಕೆ ಆನ್ ಮಾಡಲಾಗಿದೆ.',
    curb_guard_off: 'ಮೆಟ್ಟಿಲು ಮತ್ತು ತಗ್ಗು ಎಚ್ಚರಿಕೆ ಆಫ್ ಮಾಡಲಾಗಿದೆ.',
    qr_not_found: 'ಯಾವುದೇ ಕ್ಯೂಆರ್ ಕೋಡ್ ಅಥವಾ ಬಾರ್‌ಕೋಡ್ ಕಂಡುಬಂದಿಲ್ಲ.',
    target_not_found: 'ಗುರಿ ಇನ್ನೂ ಕಂಡಿಲ್ಲ. ಕ್ಯಾಮೆರಾವನ್ನು ನಿಧಾನವಾಗಿ ತಿರುಗಿಸಿ.',
    no_recent_scene: 'ಮೊದಲು ಎರಡು ಬೆರಳುಗಳಿಂದ ಟ್ಯಾಪ್ ಮಾಡಿ ದೃಶ್ಯವನ್ನು ಸೆರೆಹಿಡಿಯಿರಿ.',
    sos_triggered: 'ತುರ್ತು ಸ್ಥಳ ವಿವರ ಸಿದ್ಧವಾಗಿದೆ.',
  },
};

export function getPhrase(lang: SupportedLanguage, key: string): string {
  return PHRASES[lang]?.[key] || PHRASES.en[key] || key;
}

export function localizeTargetName(target: string, lang: SupportedLanguage): string {
  return TARGET_LABELS[lang]?.[target] || TARGET_LABELS.en[target] || target;
}

export function localizeColorName(colorKey: string, lang: SupportedLanguage): string {
  return COLOR_LABELS[lang]?.[colorKey] || COLOR_LABELS.en[colorKey] || colorKey;
}

/** Language directive appended to Gemini multimodal prompts */
export function buildGeminiLanguageInstruction(lang: SupportedLanguage): string {
  const meta = getLanguageMeta(lang);
  if (lang === 'en') {
    return 'Respond in clear, concise natural English.';
  }
  return `Respond ONLY in natural spoken ${meta.name} (${meta.nativeName} script) so an Indian screen-reader or Indic TTS speaks it clearly.`;
}

/** Pre-cacheable critical offline phrase list for Sarvam Bulbul voice packs */
export function getCoreOfflinePhrases(lang: SupportedLanguage): string[] {
  const p = PHRASES[lang] || PHRASES.en;
  const dirs = DIRECTION_LABELS[lang] || DIRECTION_LABELS.en;
  const prox = PROXIMITY_LABELS_INDIC[lang] || PROXIMITY_LABELS_INDIC.en;
  const objs = OBSTACLE_NAMES[lang] || OBSTACLE_NAMES.en;

  const base = [
    p.stop,
    p.caution,
    p.clear,
    p.scanning_active,
    p.scanning_paused,
    p.flashlight_on,
    p.flashlight_off,
    p.settings_opened,
    p.settings_closed,
    p.step_warning,
    p.listening_command,
    p.emergency_pause,
  ];

  // Add top high-priority obstacle alerts for center/left/right
  const highPriorityClasses = ['person', 'car', 'motorcycle', 'bicycle', 'stairs', 'chair'];
  const zones: Zone[] = ['center', 'left', 'right'];
  for (const cls of highPriorityClasses) {
    for (const zone of zones) {
      const fakeObj = {
        id: 0,
        class: cls,
        score: 0.9,
        smoothedBbox: { x: 0, y: 0, width: 100, height: 100, centerX: 50, centerY: 50, area: 10000 },
        rawBbox: [0, 0, 100, 100] as [number, number, number, number],
        zone,
        pendingZone: null,
        zoneFrameCount: 0,
        proximityBand: 'CRITICAL' as ProximityBand,
        velocity: 0,
        isLooming: false,
        state: 'CONFIRMED' as const,
        framesSeen: 3,
        framesMissed: 0,
        firstSeen: 0,
        lastSeen: 0,
      };
      base.push(buildLocalizedAlert(fakeObj, 'CRITICAL_INTERRUPT', lang));
      // Also push warning alert in center
      if (zone === 'center' && objs[cls] && dirs[zone] && prox.WARNING) {
        fakeObj.proximityBand = 'WARNING';
        base.push(buildLocalizedAlert(fakeObj, 'HIGH', lang));
      }
    }
  }

  return Array.from(new Set(base.filter(Boolean)));
}

/**
 * Build concise, naturally phrased pedestrian collision alert in target language
 */
export function buildLocalizedAlert(
  obj: TrackedObject,
  priority: AlertPriority,
  lang: SupportedLanguage = 'hi'
): string {
  const dict = OBSTACLE_NAMES[lang] || OBSTACLE_NAMES.en;
  const dirDict = DIRECTION_LABELS[lang] || DIRECTION_LABELS.en;
  const proxDict = PROXIMITY_LABELS_INDIC[lang] || PROXIMITY_LABELS_INDIC.en;
  const phraseDict = PHRASES[lang] || PHRASES.en;

  const obstacle = dict[obj.class] || dict['obstacle'] || obj.class;
  const direction = dirDict[obj.zone] || dirDict.center;
  const proximity = proxDict[obj.proximityBand] || proxDict.WARNING;

  if (lang === 'kn') {
    if (priority === 'CRITICAL_INTERRUPT' || obj.isLooming) {
      return `${phraseDict.stop} ${direction} ${obstacle} ${proximity} ಇದೆ.`;
    }
    if (priority === 'HIGH') {
      return `${phraseDict.caution} ${direction} ${obstacle} ${proximity} ಇದೆ.`;
    }
    return `${direction} ${obstacle} ಇದೆ.`;
  }

  if (lang === 'hi') {
    // Natural Hindi sentence structuring for urgent walking safety
    if (priority === 'CRITICAL_INTERRUPT' || obj.isLooming) {
      return `${phraseDict.stop} ${direction} ${obstacle} ${proximity} है।`;
    }
    if (priority === 'HIGH') {
      return `${phraseDict.caution} ${direction} ${obstacle} ${proximity} है।`;
    }
    // Standard warnings (≤4 words)
    return `${direction} ${obstacle}।`;
  }

  if (lang === 'en') {
    if (priority === 'CRITICAL_INTERRUPT' || obj.isLooming) {
      return `Stop. ${obstacle} ${proximity} ${direction}.`;
    }
    if (priority === 'HIGH') {
      return `Caution. ${obstacle} ${proximity}, ${direction}.`;
    }
    return `${obstacle} ${direction}.`;
  }

  // Generic Indic fallback
  if (priority === 'CRITICAL_INTERRUPT') {
    return `${phraseDict.stop} ${direction} ${obstacle} ${proximity}.`;
  }
  return `${direction} ${obstacle}.`;
}
