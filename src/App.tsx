// ============================================================
// VisionGuard — Main Application (App.tsx)
// Renamed to TriNetra — Real-Time Spatial AI Assistant
// ============================================================
// Orchestrates on-device AI vision, object tracking, 3D spatial sonar,
// directional haptics, Google Gemini Multimodal Scene Intelligence,
// text/sign OCR, light pitch detector, and target finding beacon.

import { useState, useEffect, useCallback, useRef } from 'react';
import { CameraFeed } from './components/CameraFeed';
import { HUDOverlay } from './components/HUDOverlay';
import { GesturePad } from './components/GesturePad';
import { SafetyBriefing } from './components/SafetyBriefing';
import { SettingsPanel } from './components/SettingsPanel';
import { AudioUnlockModal } from './components/AudioUnlockModal';

import { useCamera } from './hooks/useCamera';
import { useWakeLock } from './hooks/useWakeLock';
import { useTorch } from './hooks/useTorch';
import type { GestureType } from './hooks/useGestures';

import { VisionPipeline } from './engines/VisionPipeline';
import { AlertPolicyEngine } from './engines/AlertPolicyEngine';
import { SpeechEngine } from './engines/SpeechEngine';
import { SpatialAudioEngine } from './engines/SpatialAudioEngine';
import { HapticsEngine } from './engines/HapticsEngine';
import { PerformanceMonitor } from './engines/PerformanceMonitor';
import { SafetyManager } from './engines/SafetyManager';
import { SettingsStore } from './engines/SettingsStore';
import { GeminiVisionEngine } from './engines/GeminiVisionEngine';
import { LightDetectorEngine } from './engines/LightDetectorEngine';
import { TargetFinderEngine } from './engines/TargetFinderEngine';
import { TextReaderEngine } from './engines/TextReaderEngine';
import { AssistiveToolsEngine } from './engines/AssistiveToolsEngine';
import { VoiceCommandEngine } from './engines/VoiceCommandEngine';
import { parseVoiceCommand, type ParsedVoiceIntent } from './engines/CommandIntentParser';
import { CalibrationManager } from './engines/CalibrationManager';
import {
  PHRASES,
  SUPPORTED_LANGUAGES,
  getPhrase,
  localizeTargetName,
} from './i18n/IndicTranslations';

import type {
  ScanningState,
  HazardStatus,
  VerbosityMode,
  RawDetection,
  TrackedObject,
  PerformanceMetrics,
  AlertLogEntry,
  AppTheme,
  AssistiveToolMode,
  FindTargetType,
} from './types';

export function App() {
  // App lifecycle
  const [unlocked, setUnlocked] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [initProgress, setInitProgress] = useState('');
  const [safetyBriefingSeen, setSafetyBriefingSeen] = useState(() =>
    !SafetyManager.needsBriefing()
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Theme state
  const [theme, setTheme] = useState<AppTheme>(() =>
    SettingsStore.get('theme') || 'dark'
  );

  // Operational states
  const [scanningState, setScanningState] = useState<ScanningState>('IDLE');
  const [hazardStatus, setHazardStatus] = useState<HazardStatus>('CLEAR');
  const [verbosityMode, setVerbosityMode] = useState<VerbosityMode>(() =>
    SettingsStore.get('verbosityMode')
  );
  const [showDebug, setShowDebug] = useState(() =>
    SettingsStore.get('showDebugOverlay')
  );

  // Assistive Tool states
  const [activeAssistiveTool, setActiveAssistiveTool] = useState<AssistiveToolMode>('NONE');
  const [findTarget, setFindTarget] = useState<FindTargetType>(() =>
    SettingsStore.get('findTarget') || 'door'
  );
  const [lightLuminance, setLightLuminance] = useState<number>(0);
  const [isAnalyzingScene, setIsAnalyzingScene] = useState<boolean>(false);
  const [isReadingCurrency, setIsReadingCurrency] = useState<boolean>(false);
  const [isListeningVoice, setIsListeningVoice] = useState<boolean>(false);

  // Detection & metrics for HUD / Debug canvas
  const [rawDetections, setRawDetections] = useState<RawDetection[]>([]);
  const [trackedObjects, setTrackedObjects] = useState<TrackedObject[]>([]);
  const trackedObjectsRef = useRef<TrackedObject[]>([]);
  const [alertLog, setAlertLog] = useState<AlertLogEntry[]>([]);
  const [performance, setPerformance] = useState<PerformanceMetrics>(() =>
    PerformanceMonitor.getMetrics()
  );

  // Hardware hooks
  const {
    videoRef,
    stream,
    isActive: cameraActive,
    start: startCamera,
    stop: stopCamera,
    captureFrame,
  } = useCamera();
  const { acquire: acquireWakeLock, release: releaseWakeLock } = useWakeLock();
  const {
    isOn: torchOn,
    isAvailable: torchAvailable,
    isRestrictedByBrowser: torchRestricted,
    toggle: toggleTorch,
    checkAvailability: checkTorchAvailable,
  } = useTorch(stream);

  // Apply theme to document element and initialize background telemetry & saved audio rates
  useEffect(() => {
    PerformanceMonitor.init();
    HapticsEngine.init();
    const initial = SettingsStore.getAll();
    SpeechEngine.setRate(initial.speechRate);
    SpatialAudioEngine.setVolume(initial.sonarVolume);
    HapticsEngine.setIntensity(initial.hapticIntensity);

    VoiceCommandEngine.onListeningChange(setIsListeningVoice);
    return () => {
      VoiceCommandEngine.onListeningChange(() => {});
    };
  }, []);

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    }
  }, [theme]);

  // Sync settings updates
  useEffect(() => {
    return SettingsStore.subscribe((newSettings) => {
      setTheme(newSettings.theme);
      setVerbosityMode(newSettings.verbosityMode);
      setShowDebug(newSettings.showDebugOverlay);
      SpeechEngine.setRate(newSettings.speechRate);
      SpatialAudioEngine.setVolume(newSettings.sonarVolume);
      HapticsEngine.setIntensity(newSettings.hapticIntensity);

      if (newSettings.findTarget) {
        setFindTarget(newSettings.findTarget);
        TargetFinderEngine.setTarget(newSettings.findTarget);
      }
      if (newSettings.lightDetectorVolume !== undefined) {
        LightDetectorEngine.setVolume(newSettings.lightDetectorVolume);
      }
    });
  }, []);

  // Sync alert log updates
  useEffect(() => {
    SpeechEngine.onAlertLogChange((log) => {
      setAlertLog(log);
    });
  }, []);

  // Sync hazard status
  useEffect(() => {
    AlertPolicyEngine.onHazardStatus((status) => {
      setHazardStatus(status);
    });
  }, []);

  // Performance metrics periodic poll
  useEffect(() => {
    const interval = setInterval(() => {
      setPerformance(PerformanceMonitor.getMetrics());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Poll light luminance if light detector active
  useEffect(() => {
    if (activeAssistiveTool !== 'LIGHT_DETECTOR') return;
    const interval = setInterval(() => {
      setLightLuminance(LightDetectorEngine.getLuminancePercent());
    }, 150);
    return () => clearInterval(interval);
  }, [activeAssistiveTool]);

  // Bind video element to VisionPipeline when camera becomes active
  useEffect(() => {
    if (cameraActive && videoRef.current) {
      VisionPipeline.setVideoSource(videoRef.current);

      // Connect detection callbacks
      VisionPipeline.onRawDetections((detections) => {
        setRawDetections(detections);
      });

      VisionPipeline.onTrackedObjects((objects) => {
        trackedObjectsRef.current = objects;
        setTrackedObjects(objects);
        AlertPolicyEngine.evaluate(objects);

        // If target finder active, check local COCO matches & hybrid Gemini fallback
        if (activeAssistiveTool === 'FIND_TARGET') {
          TargetFinderEngine.checkLocalMatches(objects, () => captureFrame(1280, 0.85));
        }
      });

      // Start pipeline if scanning is ACTIVE
      if (scanningState === 'ACTIVE') {
        VisionPipeline.start();
      }
    }
  }, [cameraActive, scanningState, videoRef, activeAssistiveTool]);

  // Handle visibility changes (pause when app is backgrounded to save battery)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (scanningState === 'ACTIVE') {
          VisionPipeline.stop();
          SpatialAudioEngine.stopAll();
          LightDetectorEngine.stop();
          TextReaderEngine.stop();
          TargetFinderEngine.stop();
          releaseWakeLock();
        }
      } else if (document.visibilityState === 'visible') {
        if (scanningState === 'ACTIVE') {
          VisionPipeline.start();
          acquireWakeLock();
          SpeechEngine.speak('Navigation resumed', 'HIGH');
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [scanningState, acquireWakeLock, releaseWakeLock]);

  // Unlock and initialize all subsystems
  const handleUnlock = async () => {
    setIsInitializing(true);
    setInitProgress('Unlocking speech and spatial audio...');

    try {
      // 1. Initialize audio & haptic engines (Web Speech, Web Audio, Vibration)
      SpeechEngine.init();
      SpatialAudioEngine.init();
      HapticsEngine.init();

      // 2. Start Camera
      setInitProgress('Activating camera feed...');
      await startCamera();

      // 3. Acquire Screen Wake Lock
      await acquireWakeLock();

      // 4. Load AI Model
      setInitProgress('Loading spatial vision model...');
      const modelReady = await VisionPipeline.loadModel((msg) => {
        setInitProgress(msg);
      });

      if (modelReady) {
        setUnlocked(true);
        setScanningState('ACTIVE');
        const lang = SettingsStore.get('language') || 'hi';
        SpeechEngine.speak(getPhrase(lang, 'trinetra_active'), 'HIGH');
      } else {
        setInitProgress('Model load failed. Tap to retry.');
        SpeechEngine.speak('Failed to load vision model. Please check internet connection and retry.', 'HIGH');
      }
    } catch (err) {
      console.error('[App] Init error:', err);
      setInitProgress('Initialization error. Tap to retry.');
      SpeechEngine.speak('Camera or audio initialization error. Please check permissions.', 'HIGH');
    } finally {
      setIsInitializing(false);
    }
  };

  // Toggle Scanning (Active <-> Paused)
  const toggleScanning = useCallback(() => {
    const lang = SettingsStore.get('language') || 'hi';
    if (scanningState === 'ACTIVE') {
      VisionPipeline.stop();
      SpatialAudioEngine.stopAll();
      LightDetectorEngine.stop();
      TextReaderEngine.stop();
      TargetFinderEngine.stop();
      setActiveAssistiveTool('NONE');
      SpeechEngine.cancel();
      setScanningState('PAUSED');
      const phrase = PHRASES[lang]?.scanning_paused || 'Scanning paused';
      SpeechEngine.speak(phrase, 'HIGH');
    } else {
      VisionPipeline.start();
      setScanningState('ACTIVE');
      const phrase = PHRASES[lang]?.scanning_active || 'Scanning active';
      SpeechEngine.speak(phrase, 'HIGH');
    }
  }, [scanningState]);

  // Repeat Latest Hazard
  const repeatHazardSummary = useCallback(() => {
    const summary = AlertPolicyEngine.getLastSummary();
    SpeechEngine.speak(summary, 'HIGH');
  }, []);

  // Announce Status (Mode, Battery, FPS)
  const announceStatus = useCallback(async () => {
    let batteryText = '';
    try {
      if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
        const b = await (navigator as any).getBattery();
        if (typeof b?.level === 'number') {
          batteryText = `Battery ${Math.round(b.level * 100)} percent. `;
        }
      }
    } catch {
      // Ignore
    }

    const metrics = PerformanceMonitor.getMetrics();
    if (!batteryText && metrics.batteryPct !== null) {
      batteryText = `Battery ${Math.round(metrics.batteryPct)} percent. `;
    }

    const lang = SettingsStore.get('language') || 'hi';
    const fps = metrics.effectiveFps > 0 ? metrics.effectiveFps : 4;
    const batteryPct = batteryText.match(/\d+/)?.[0];

    const modeMap: Record<VerbosityMode, string> = {
      FULL: getPhrase(lang, 'mode_full'),
      VOICE_ONLY: getPhrase(lang, 'mode_voice'),
      SONAR_ONLY: getPhrase(lang, 'mode_sonar'),
      EMERGENCY_ONLY: getPhrase(lang, 'mode_emergency'),
    };
    const batteryPart = batteryPct
      ? lang === 'hi'
        ? `बैटरी ${batteryPct} प्रतिशत। `
        : lang === 'kn'
          ? `ಬ್ಯಾಟರಿ ${batteryPct} ಶೇಕಡಾ. `
          : `Battery ${batteryPct} percent. `
      : '';
    const fpsPart =
      lang === 'hi'
        ? `गति ${fps} फ्रेम प्रति सेकंड। `
        : lang === 'kn'
          ? `ವೇಗ ${fps} ಫ್ರೇಮ್‌ಗಳು. `
          : `Running at ${fps} frames per second. `;
    const statusText = `${modeMap[verbosityMode]} ${batteryPart}${fpsPart}${hazardStatus}.`;

    SpeechEngine.speak(statusText, 'HIGH');
  }, [verbosityMode, hazardStatus]);

  // Cycle Verbosity Mode
  const cycleVerbosityMode = useCallback(() => {
    const lang = SettingsStore.get('language') || 'hi';
    const modes: VerbosityMode[] = [
      'FULL',
      'VOICE_ONLY',
      'SONAR_ONLY',
      'EMERGENCY_ONLY',
    ];
    const currentIndex = modes.indexOf(verbosityMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];

    SettingsStore.set({ verbosityMode: nextMode });
    const keys: Record<VerbosityMode, string> = {
      FULL: 'mode_full',
      VOICE_ONLY: 'mode_voice',
      SONAR_ONLY: 'mode_sonar',
      EMERGENCY_ONLY: 'mode_emergency',
    };
    SpeechEngine.speak(getPhrase(lang, keys[nextMode]), 'HIGH');
  }, [verbosityMode]);

  // Emergency Pause (Kill everything)
  const emergencyPause = useCallback(() => {
    const lang = SettingsStore.get('language') || 'hi';
    VisionPipeline.stop();
    SpatialAudioEngine.stopAll();
    LightDetectorEngine.stop();
    TextReaderEngine.stop();
    TargetFinderEngine.stop();
    VoiceCommandEngine.cancel();
    setActiveAssistiveTool('NONE');
    SpeechEngine.cancel();
    setScanningState('PAUSED');
    SpeechEngine.speak(getPhrase(lang, 'emergency_pause'), 'CRITICAL_INTERRUPT');
  }, []);

  // Flashlight toggle with spoken confirmation & browser restriction detection
  const handleTorchToggle = useCallback(async () => {
    const isReady = checkTorchAvailable();
    if (!isReady) {
      if (torchRestricted) {
        SpeechEngine.speak('Flashlight is restricted by your browser. iOS Safari blocks web flashlight access.', 'HIGH');
      } else {
        SpeechEngine.speak('Flashlight not available on this camera or browser.', 'HIGH');
      }
      return;
    }
    const nextState = await toggleTorch();
    const lang = SettingsStore.get('language') || 'hi';
    const phrase = nextState
      ? (PHRASES[lang]?.flashlight_on || 'Flashlight on')
      : (PHRASES[lang]?.flashlight_off || 'Flashlight off');
    SpeechEngine.speak(phrase, 'HIGH');
  }, [checkTorchAvailable, torchRestricted, toggleTorch]);

  // 1. Describe Scene (Google Gemini Multimodal AI)
  const handleDescribeScene = useCallback(async () => {
    if (isAnalyzingScene) return;
    const lang = SettingsStore.get('language') || 'hi';
    const frame = captureFrame(1600, 0.95);
    if (!frame) {
      SpeechEngine.speak(getPhrase(lang, 'camera_not_ready'), 'HIGH');
      return;
    }

    setIsAnalyzingScene(true);
    SpeechEngine.speak(getPhrase(lang, 'analyzing_scene'), 'HIGH');

    const latestObjects = trackedObjectsRef.current;
    const objectsSummary =
      latestObjects.length > 0
        ? latestObjects.map((o) => `${o.class} ${o.proximityBand.toLowerCase()}`).join(', ')
        : getPhrase(lang, 'clear');

    try {
      const description = await GeminiVisionEngine.describeScene(frame, objectsSummary);
      SpeechEngine.speak(description, 'CRITICAL_INTERRUPT');
    } catch {
      SpeechEngine.speak(getPhrase(lang, 'scene_failed'), 'HIGH');
    } finally {
      setIsAnalyzingScene(false);
    }
  }, [captureFrame, isAnalyzingScene]);

  // 2. Toggle Text Reader (OCR)
  const handleToggleTextReader = useCallback(() => {
    if (activeAssistiveTool === 'TEXT_READER') {
      TextReaderEngine.stop();
      setActiveAssistiveTool('NONE');
    } else {
      LightDetectorEngine.stop();
      TargetFinderEngine.stop();
      TextReaderEngine.start(() => captureFrame(1600, 0.95));
      setActiveAssistiveTool('TEXT_READER');
    }
  }, [activeAssistiveTool, captureFrame]);

  // 3. Toggle Light Detector Tone
  const handleToggleLightDetector = useCallback(() => {
    const lang = SettingsStore.get('language') || 'hi';
    if (activeAssistiveTool === 'LIGHT_DETECTOR') {
      LightDetectorEngine.stop();
      setActiveAssistiveTool('NONE');
      SpeechEngine.speak(getPhrase(lang, 'light_tone_off'), 'MEDIUM');
    } else {
      if (!videoRef.current) return;
      TextReaderEngine.stop();
      TargetFinderEngine.stop();
      LightDetectorEngine.start(videoRef.current);
      setActiveAssistiveTool('LIGHT_DETECTOR');
      SpeechEngine.speak(getPhrase(lang, 'light_tone_on'), 'HIGH');
    }
  }, [activeAssistiveTool, videoRef]);

  // 4. Cycle / Toggle Target Finder Mode
  const handleCycleFindTarget = useCallback(
    (forward = true) => {
      const lang = SettingsStore.get('language') || 'hi';
      TextReaderEngine.stop();
      LightDetectorEngine.stop();

      const newTarget = forward
        ? TargetFinderEngine.cycleNextTarget()
        : TargetFinderEngine.cyclePrevTarget();

      setFindTarget(newTarget);
      SettingsStore.set({ findTarget: newTarget });
      TargetFinderEngine.start();
      setActiveAssistiveTool('FIND_TARGET');

      const localName = localizeTargetName(newTarget, lang);
      SpeechEngine.speak(localName, 'HIGH');
    },
    []
  );

  // 5. Read Currency
  const handleTriggerCurrency = useCallback(async () => {
    if (isReadingCurrency) return;
    const lang = SettingsStore.get('language') || 'hi';
    const frame = captureFrame(1600, 0.95);
    if (!frame) {
      SpeechEngine.speak(getPhrase(lang, 'camera_not_ready'), 'HIGH');
      return;
    }

    setIsReadingCurrency(true);
    SpeechEngine.speak(getPhrase(lang, 'reading_currency'), 'HIGH');
    try {
      const result = await GeminiVisionEngine.readCurrency(frame);
      SpeechEngine.speak(result, 'CRITICAL_INTERRUPT');
    } catch (err: unknown) {
      console.error('Currency reader error:', err);
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('NO_API_KEY')) {
        SpeechEngine.speak('Google API key not configured. Add it in Settings.', 'HIGH');
      } else {
        SpeechEngine.speak(getPhrase(lang, 'currency_failed'), 'HIGH');
      }
    } finally {
      setIsReadingCurrency(false);
    }
  }, [captureFrame, isReadingCurrency]);

  // 6. Barcode / UPI QR Scan
  const handleScanBarcode = useCallback(async () => {
    const lang = SettingsStore.get('language') || 'hi';
    if (!videoRef.current) {
      SpeechEngine.speak(getPhrase(lang, 'camera_not_ready'), 'HIGH');
      return;
    }
    const result = await AssistiveToolsEngine.scanBarcode(videoRef.current, lang);
    if (result) {
      HapticsEngine.pulse(60);
      SpeechEngine.speak(result, 'CRITICAL_INTERRUPT');
    } else {
      // Fallback: let Gemini read any visible text/QR if native BarcodeDetector unsupported
      const frame = captureFrame(1600, 0.95);
      if (frame && GeminiVisionEngine.hasApiKey()) {
        SpeechEngine.speak(getPhrase(lang, 'reading_text'), 'HIGH');
        const text = await GeminiVisionEngine.readText(frame);
        SpeechEngine.speak(text, 'CRITICAL_INTERRUPT');
      } else {
        SpeechEngine.speak(getPhrase(lang, 'qr_not_found'), 'HIGH');
      }
    }
  }, [videoRef, captureFrame]);

  // 7. Identify Center Color (Offline)
  const handleCheckColor = useCallback(() => {
    const lang = SettingsStore.get('language') || 'hi';
    if (!videoRef.current) {
      SpeechEngine.speak(getPhrase(lang, 'camera_not_ready'), 'HIGH');
      return;
    }
    const colorName = AssistiveToolsEngine.identifyCenterColor(videoRef.current, lang);
    if (colorName) {
      HapticsEngine.pulse(45);
      SpeechEngine.speak(colorName, 'CRITICAL_INTERRUPT');
    } else {
      SpeechEngine.speak(getPhrase(lang, 'camera_not_ready'), 'HIGH');
    }
  }, [videoRef]);

  // 8. Emergency SOS Location
  const handleTriggerSos = useCallback(() => {
    const lang = SettingsStore.get('language') || 'hi';
    void AssistiveToolsEngine.triggerSos(lang);
  }, []);

  // Toggle light/dark theme
  const toggleTheme = useCallback(() => {
    const lang = SettingsStore.get('language') || 'hi';
    const nextTheme: AppTheme = theme === 'dark' ? 'light' : 'dark';
    SettingsStore.set({ theme: nextTheme });
    SpeechEngine.speak(
      getPhrase(lang, nextTheme === 'dark' ? 'dark_mode' : 'light_mode'),
      'HIGH'
    );
  }, [theme]);

  // Cycle languages on the fly via 3-finger horizontal swipe
  const cycleLanguage = useCallback((forward: boolean = true) => {
    const currentLang = SettingsStore.get('language') || 'hi';
    const langCodes = SUPPORTED_LANGUAGES.map((l) => l.code);
    const currentIndex = langCodes.indexOf(currentLang);
    const nextIndex = forward
      ? (currentIndex + 1) % langCodes.length
      : (currentIndex - 1 + langCodes.length) % langCodes.length;
    const nextLang = langCodes[nextIndex];

    SettingsStore.set({ language: nextLang });
    HapticsEngine.pulse(45);
    const phrase = PHRASES[nextLang]?.language_switched || `Language changed to ${nextLang}`;
    SpeechEngine.speak(phrase, 'CRITICAL_INTERRUPT');
  }, []);

  // Execute parsed voice command across ALL settings and navigation features
  const executeVoiceIntent = useCallback(
    async (intent: ParsedVoiceIntent): Promise<'PAUSE' | 'KEEP'> => {
      const lang = SettingsStore.get('language') || 'hi';

      switch (intent.type) {
        case 'SET_LANGUAGE': {
          SettingsStore.set({ language: intent.language });
          const phrase = PHRASES[intent.language]?.language_switched || `Language ${intent.language}`;
          SpeechEngine.speak(phrase, 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'SET_SPEED': {
          SettingsStore.set({ speechRate: intent.rate });
          SpeechEngine.setRate(intent.rate);
          SpeechEngine.speak(`Speech rate ${intent.rate.toFixed(1)}`, 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'ADJUST_SPEED': {
          const current = SettingsStore.get('speechRate') || 1.1;
          const next = Math.max(0.6, Math.min(1.8, Math.round((current + intent.delta) * 10) / 10));
          SettingsStore.set({ speechRate: next });
          SpeechEngine.setRate(next);
          SpeechEngine.speak(`Speech rate ${next.toFixed(1)}`, 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'SET_VERBOSITY': {
          SettingsStore.set({ verbosityMode: intent.mode });
          const keys: Record<VerbosityMode, string> = {
            FULL: 'mode_full',
            VOICE_ONLY: 'mode_voice',
            SONAR_ONLY: 'mode_sonar',
            EMERGENCY_ONLY: 'mode_emergency',
          };
          SpeechEngine.speak(getPhrase(lang, keys[intent.mode]), 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'SET_HAPTICS': {
          SettingsStore.set({ hapticIntensity: intent.intensity });
          HapticsEngine.setIntensity(intent.intensity);
          HapticsEngine.pulse(65);
          SpeechEngine.speak(`Vibration ${intent.intensity.toLowerCase()}`, 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'SET_CAMERA_PRESET': {
          CalibrationManager.applyPreset(intent.preset);
          SpeechEngine.speak(`Camera preset set to ${intent.preset}`, 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'SET_CONFIDENCE': {
          SettingsStore.set({ confidenceThreshold: intent.threshold });
          SpeechEngine.speak(
            `Detection sensitivity ${Math.round(intent.threshold * 100)} percent`,
            'CRITICAL_INTERRUPT'
          );
          return 'KEEP';
        }
        case 'ADJUST_CONFIDENCE': {
          const cur = SettingsStore.get('confidenceThreshold') || 0.3;
          const next = Math.max(0.3, Math.min(0.8, Math.round((cur + intent.delta) * 20) / 20));
          SettingsStore.set({ confidenceThreshold: next });
          SpeechEngine.speak(
            `Detection sensitivity ${Math.round(next * 100)} percent`,
            'CRITICAL_INTERRUPT'
          );
          return 'KEEP';
        }
        case 'SET_AMBIENT_INTERVAL': {
          SettingsStore.set({ ambientStatusInterval: intent.seconds });
          SpeechEngine.speak(`Clear path every ${intent.seconds} seconds`, 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'SET_FIND_TARGET': {
          TextReaderEngine.stop();
          LightDetectorEngine.stop();
          setFindTarget(intent.target);
          SettingsStore.set({ findTarget: intent.target });
          TargetFinderEngine.setTarget(intent.target);
          if (intent.activate) {
            TargetFinderEngine.start();
            setActiveAssistiveTool('FIND_TARGET');
          }
          SpeechEngine.speak(localizeTargetName(intent.target, lang), 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'STOP_FIND_TARGET': {
          TargetFinderEngine.stop();
          if (activeAssistiveTool === 'FIND_TARGET') setActiveAssistiveTool('NONE');
          SpeechEngine.speak('Target finder stopped.', 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'SET_THEME': {
          SettingsStore.set({ theme: intent.theme });
          SpeechEngine.speak(
            getPhrase(lang, intent.theme === 'dark' ? 'dark_mode' : 'light_mode'),
            'CRITICAL_INTERRUPT'
          );
          return 'KEEP';
        }
        case 'SET_DEBUG_OVERLAY': {
          SettingsStore.set({ showDebugOverlay: intent.enabled });
          SpeechEngine.speak(
            `Debug overlay ${intent.enabled ? 'enabled' : 'disabled'}`,
            'CRITICAL_INTERRUPT'
          );
          return 'KEEP';
        }
        case 'SET_VOICE_ENGINE': {
          SettingsStore.set({ voiceEngine: intent.mode });
          SpeechEngine.speak(
            intent.mode === 'SARVAM_CLOUD' ? 'Sarvam cloud voice enabled' : 'Offline hybrid voice enabled',
            'CRITICAL_INTERRUPT'
          );
          return 'KEEP';
        }
        case 'SET_CURB_GUARD': {
          SettingsStore.set({ curbGuardEnabled: intent.enabled });
          SpeechEngine.speak(
            getPhrase(lang, intent.enabled ? 'curb_guard_on' : 'curb_guard_off'),
            'CRITICAL_INTERRUPT'
          );
          return 'KEEP';
        }
        case 'TORCH': {
          if (
            intent.state === 'toggle' ||
            (intent.state === 'on' && !torchOn) ||
            (intent.state === 'off' && torchOn)
          ) {
            await handleTorchToggle();
          } else {
            SpeechEngine.speak(
              getPhrase(lang, torchOn ? 'flashlight_on' : 'flashlight_off'),
              'CRITICAL_INTERRUPT'
            );
          }
          return 'KEEP';
        }
        case 'SCANNING': {
          if (intent.state === 'emergency') {
            emergencyPause();
            return 'PAUSE';
          }
          if (intent.state === 'pause') {
            if (scanningState === 'ACTIVE') toggleScanning();
            else SpeechEngine.speak(getPhrase(lang, 'scanning_paused'), 'CRITICAL_INTERRUPT');
            return 'PAUSE';
          }
          VisionPipeline.start();
          setScanningState('ACTIVE');
          SpeechEngine.speak(getPhrase(lang, 'scanning_active'), 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
        case 'REPEAT_SUMMARY':
          repeatHazardSummary();
          return 'KEEP';
        case 'ANNOUNCE_STATUS':
          await announceStatus();
          return 'KEEP';
        case 'DESCRIBE_SCENE':
          await handleDescribeScene();
          return 'KEEP';
        case 'READ_TEXT':
          if (intent.action === 'off' && activeAssistiveTool !== 'TEXT_READER') return 'KEEP';
          if (intent.action === 'on' && activeAssistiveTool === 'TEXT_READER') return 'KEEP';
          handleToggleTextReader();
          return 'KEEP';
        case 'READ_CURRENCY':
          await handleTriggerCurrency();
          return 'KEEP';
        case 'SCAN_BARCODE':
          await handleScanBarcode();
          return 'KEEP';
        case 'CHECK_COLOR':
          handleCheckColor();
          return 'KEEP';
        case 'LIGHT_DETECTOR':
          if (intent.action === 'off' && activeAssistiveTool !== 'LIGHT_DETECTOR') return 'KEEP';
          if (intent.action === 'on' && activeAssistiveTool === 'LIGHT_DETECTOR') return 'KEEP';
          handleToggleLightDetector();
          return 'KEEP';
        case 'SETTINGS_MODAL':
          setSettingsOpen(intent.open);
          SpeechEngine.speak(
            getPhrase(lang, intent.open ? 'settings_opened' : 'settings_closed'),
            'CRITICAL_INTERRUPT'
          );
          return 'KEEP';
        case 'SOS_LOCATION':
          handleTriggerSos();
          return 'KEEP';
        case 'VOICE_HELP':
          SpeechEngine.speak(getPhrase(lang, 'voice_help'), 'CRITICAL_INTERRUPT');
          return 'KEEP';
        case 'FOLLOW_UP_QUESTION': {
          if (!GeminiVisionEngine.hasRecentScene()) {
            await handleDescribeScene();
            return 'KEEP';
          }
          SpeechEngine.speak(getPhrase(lang, 'analyzing_scene'), 'HIGH');
          const answer = await GeminiVisionEngine.askFollowUp(intent.question);
          SpeechEngine.speak(answer, 'CRITICAL_INTERRUPT');
          return 'KEEP';
        }
      }
    },
    [
      activeAssistiveTool,
      announceStatus,
      emergencyPause,
      handleCheckColor,
      handleDescribeScene,
      handleScanBarcode,
      handleToggleLightDetector,
      handleToggleTextReader,
      handleTorchToggle,
      handleTriggerCurrency,
      handleTriggerSos,
      repeatHazardSummary,
      scanningState,
      toggleScanning,
      torchOn,
    ]
  );

  // Trigger hands-free / Push-to-Talk voice command safely
  const handleVoiceCommand = useCallback(async () => {
    const lang = SettingsStore.get('language') || 'hi';
    if (!SettingsStore.get('voiceCommandsEnabled')) {
      SpeechEngine.speak('Voice commands are disabled in Settings.', 'HIGH');
      return;
    }

    // Second tap while actively recording stops early and lets active listener transcribe
    if (VoiceCommandEngine.isListening()) {
      VoiceCommandEngine.finishEarly();
      return;
    }

    const wasActive = scanningState === 'ACTIVE';
    if (wasActive) {
      VisionPipeline.stop();
    }

    let stayPaused = false;
    try {
      const result = await VoiceCommandEngine.listenForCommand(lang);
      if (result.status === 'CANCELLED') {
        return;
      }

      if (result.status === 'PERMISSION_DENIED') {
        SpeechEngine.speak(getPhrase(lang, 'microphone_denied'), 'HIGH');
      } else if (result.status === 'NO_SPEECH') {
        SpeechEngine.speak(getPhrase(lang, 'voice_no_speech'), 'HIGH');
      } else if (result.status !== 'OK' || !result.transcript) {
        SpeechEngine.speak(getPhrase(lang, 'voice_unavailable'), 'HIGH');
      } else {
        SpeechEngine.logEntry(`🎙️ "${result.transcript}"`, 'BACKGROUND');
        const intent = parseVoiceCommand(result.transcript);
        if (!intent) {
          SpeechEngine.speak(getPhrase(lang, 'command_not_understood'), 'HIGH');
        } else {
          const outcome = await executeVoiceIntent(intent);
          stayPaused = outcome === 'PAUSE';
        }
      }
    } catch (err) {
      console.error('[App] Voice command error:', err);
      SpeechEngine.speak(getPhrase(lang, 'voice_unavailable'), 'HIGH');
    } finally {
      if (wasActive && !stayPaused) {
        VisionPipeline.start();
      }
    }
  }, [executeVoiceIntent, scanningState]);

  // Bind Bluetooth / wired headphone Play/Pause button to Voice Commands
  useEffect(() => {
    if (!unlocked) return;
    return VoiceCommandEngine.bindMediaButton(() => {
      void handleVoiceCommand();
    });
  }, [unlocked, handleVoiceCommand]);

  // Keyboard shortcuts for desktop/screen-reader accessibility (Enter/Space=Scan, V=Voice, Esc=Close)
  useEffect(() => {
    if (!unlocked || !safetyBriefingSeen || settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        void handleVoiceCommand();
      } else if ((e.key === 'Enter' || e.key === ' ') && tag !== 'BUTTON') {
        e.preventDefault();
        toggleScanning();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [unlocked, safetyBriefingSeen, settingsOpen, handleVoiceCommand, toggleScanning]);

  const handleHoldArmed = useCallback(() => {
    SpeechEngine.cancel();
    SpatialAudioEngine.stopAll();
    void SpatialAudioEngine.resume();
  }, []);

  // Handle blind-first touch gestures
  const handleGesture = useCallback(
    (gesture: GestureType) => {
      const lang = SettingsStore.get('language') || 'hi';
      switch (gesture) {
        case 'tap':
          toggleScanning();
          break;
        case 'double-tap':
          repeatHazardSummary();
          break;
        case 'swipe-up':
          handleTorchToggle();
          break;
        case 'swipe-down':
          announceStatus();
          break;
        case 'swipe-right':
          cycleVerbosityMode();
          break;
        case 'swipe-left':
          toggleTheme();
          break;
        case 'long-press':
          void handleVoiceCommand();
          break;
        case 'two-finger-tap':
          handleDescribeScene();
          break;
        case 'two-finger-double-tap':
          handleTriggerCurrency();
          break;
        case 'two-finger-swipe-up':
          handleToggleTextReader();
          break;
        case 'two-finger-swipe-down':
          handleToggleLightDetector();
          break;
        case 'two-finger-swipe-right':
          handleCycleFindTarget(true);
          break;
        case 'two-finger-swipe-left':
          handleCycleFindTarget(false);
          break;
        case 'two-finger-long-press':
          setSettingsOpen((prev) => {
            const next = !prev;
            SpeechEngine.speak(
              getPhrase(lang, next ? 'settings_opened' : 'settings_closed'),
              'CRITICAL_INTERRUPT'
            );
            return next;
          });
          break;
        case 'three-finger-tap':
          emergencyPause();
          break;
        case 'three-finger-swipe-right':
          cycleLanguage(true);
          break;
        case 'three-finger-swipe-left':
          cycleLanguage(false);
          break;
        case 'three-finger-swipe-up':
          void handleScanBarcode();
          break;
        case 'three-finger-swipe-down':
          handleCheckColor();
          break;
        default:
          break;
      }
    },
    [
      toggleScanning,
      repeatHazardSummary,
      handleTorchToggle,
      announceStatus,
      cycleVerbosityMode,
      toggleTheme,
      cycleLanguage,
      handleVoiceCommand,
      handleDescribeScene,
      handleToggleTextReader,
      handleToggleLightDetector,
      handleCycleFindTarget,
      handleTriggerCurrency,
      handleScanBarcode,
      handleCheckColor,
      emergencyPause,
    ]
  );

  return (
    <main
      className={`relative w-screen h-screen overflow-hidden select-none transition-colors duration-200 ${
        theme === 'dark' ? 'bg-[#090A0F]' : 'bg-slate-50'
      }`}
    >
      {/* 1. Camera Feed & Debug Visuals */}
      <CameraFeed
        videoRef={videoRef}
        showDebug={showDebug}
        rawDetections={rawDetections}
        trackedObjects={trackedObjects}
      />

      {/* 2. HUD Overlay (Non-interactive visual stats with quick controls) */}
      <HUDOverlay
        theme={theme}
        scanningState={scanningState}
        hazardStatus={hazardStatus}
        verbosityMode={verbosityMode}
        performance={performance}
        alertLog={alertLog}
        showDebug={showDebug}
        torchActive={torchOn}
        activeAssistiveTool={activeAssistiveTool}
        findTarget={findTarget}
        lightLuminancePercent={lightLuminance}
        isAnalyzingScene={isAnalyzingScene}
        isReadingCurrency={isReadingCurrency}
        isListeningVoice={isListeningVoice}
        onToggleTheme={toggleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
        onTriggerDescribe={handleDescribeScene}
        onToggleTextReader={handleToggleTextReader}
        onToggleLightDetector={handleToggleLightDetector}
        onCycleFindTarget={() => handleCycleFindTarget(true)}
        onTriggerCurrency={handleTriggerCurrency}
        onTriggerVoiceCommand={() => void handleVoiceCommand()}
        onScanBarcode={() => void handleScanBarcode()}
        onCheckColor={handleCheckColor}
        onTriggerSos={handleTriggerSos}
      />

      {/* 3. Full-Screen Gesture Interaction Surface */}
      {unlocked && (
        <GesturePad
          theme={theme}
          onGesture={handleGesture}
          onHoldArmed={handleHoldArmed}
          disabled={settingsOpen || !safetyBriefingSeen}
        />
      )}

      {/* 4. Safety Notice Briefing (First Run Modal) */}
      {unlocked && !safetyBriefingSeen && (
        <SafetyBriefing
          theme={theme}
          onDismiss={() => {
            setSafetyBriefingSeen(true);
            const lang = SettingsStore.get('language') || 'hi';
            SpeechEngine.speak(getPhrase(lang, 'safety_acknowledged'), 'HIGH');
          }}
        />
      )}

      {/* 5. Accessible Settings Panel */}
      <SettingsPanel
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      {/* 6. Initial User Gesture / Audio Unlock Overlay */}
      {!unlocked && (
        <AudioUnlockModal
          theme={theme}
          onToggleTheme={toggleTheme}
          onUnlock={handleUnlock}
          isInitializing={isInitializing}
          initProgress={initProgress}
        />
      )}
    </main>
  );
}

export default App;
