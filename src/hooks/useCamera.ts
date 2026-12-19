// ============================================================
// VisionGuard — useCamera Hook
// ============================================================
// Manages rear camera access with proper iOS/Android handling.

import { useCallback, useEffect, useRef, useState } from 'react';
import { SpeechEngine } from '../engines/SpeechEngine';
import { SettingsStore } from '../engines/SettingsStore';
import { getPhrase } from '../i18n/IndicTranslations';

interface UseCameraReturn {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  stream: MediaStream | null;
  isActive: boolean;
  error: string | null;
  start: () => Promise<void>;
  stop: () => void;
  captureFrame: (maxDimension?: number, quality?: number) => string | null;
}

export function useCamera(): UseCameraReturn {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const start = useCallback(async () => {
    try {
      setError(null);

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = mediaStream;
      setStream(mediaStream);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        // Ensure inline playback on iOS
        videoRef.current.setAttribute('playsinline', '');
        videoRef.current.setAttribute('webkit-playsinline', '');
        videoRef.current.muted = true;

        await videoRef.current.play();
        setIsActive(true);
      }
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'Camera access failed';
      setError(errMsg);
      setIsActive(false);

      const lang = SettingsStore.get('language') || 'hi';
      if (
        err instanceof DOMException &&
        err.name === 'NotAllowedError'
      ) {
        SpeechEngine.speak(
          lang === 'hi'
            ? 'कैमरा अनुमति अस्वीकृत। कृपया कैमरा अनुमति दें।'
            : lang === 'kn'
              ? 'ಕ್ಯಾಮೆರಾ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಅನುಮತಿ ನೀಡಿ.'
              : 'Camera permission denied. TriNetra requires camera access to detect obstacles.',
          'HIGH',
          'WARNING'
        );
      } else if (
        err instanceof DOMException &&
        err.name === 'NotFoundError'
      ) {
        SpeechEngine.speak(
          getPhrase(lang, 'camera_not_ready'),
          'HIGH',
          'WARNING'
        );
      } else {
        SpeechEngine.speak(
          getPhrase(lang, 'camera_unclear'),
          'HIGH',
          'WARNING'
        );
      }
    }
  }, []);

  const stop = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsActive(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const captureFrame = useCallback(
    (maxDimension = 1024, quality = 0.85): string | null => {
      const video = videoRef.current;
      if (!video || !video.videoWidth || !video.videoHeight) {
        return null;
      }

      let { videoWidth: width, videoHeight: height } = video;
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(video, 0, 0, width, height);
      return canvas.toDataURL('image/jpeg', quality);
    },
    []
  );

  return { videoRef, stream, isActive, error, start, stop, captureFrame };
}
