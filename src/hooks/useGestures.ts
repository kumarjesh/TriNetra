// ============================================================
// TriNetra — useGestures Hook (Blind-First Touch Engine)
// ============================================================
// Robust full-screen gesture recognition designed specifically for
// visually impaired users. Eliminates false swipes caused by multi-finger
// landing/lifting micro-delays AND protects timers from React re-renders
// via stable callback refs.
//
// Supports:
// - Single tap: toggle scanning
// - Double tap: repeat hazard summary
// - Triple tap / three-finger tap: emergency pause
// - Long press (1 finger >= 550ms): voice command (fires on release with full browser UserActivation, or auto-fires at 1.3s)
// - Two-finger long press (>= 550ms): open / close settings
// - Two-finger tap: Google Gemini Multimodal Scene AI
// - Two-finger double tap: currency / banknote reader
// - Swipes (1 finger): up (torch), down (status), left (theme), right (audio mode)
// - Swipes (2 fingers): up (OCR), down (light detector), left/right (find target)
// - Swipes (3 fingers): left/right (language), up (QR/Barcode), down (color)

import { useCallback, useEffect, useRef } from 'react';

export type GestureType =
  | 'tap'
  | 'double-tap'
  | 'long-press'
  | 'swipe-up'
  | 'swipe-down'
  | 'swipe-left'
  | 'swipe-right'
  | 'two-finger-tap'
  | 'two-finger-double-tap'
  | 'two-finger-long-press'
  | 'two-finger-swipe-up'
  | 'two-finger-swipe-down'
  | 'two-finger-swipe-left'
  | 'two-finger-swipe-right'
  | 'three-finger-tap'
  | 'three-finger-swipe-left'
  | 'three-finger-swipe-right'
  | 'three-finger-swipe-up'
  | 'three-finger-swipe-down';

interface GestureCallbacks {
  onGesture: (gesture: GestureType) => void;
}

/** Minimum displacement (px) for a deliberate swipe */
const SWIPE_THRESHOLD = 50;
/** Max time (ms) between taps for multi-tap detection */
const MULTI_TAP_WINDOW = 350;
/** Debounce delay (ms) to confirm single or double tap */
const TAP_DEBOUNCE_DELAY = 280;
/** Hold duration (ms) to arm/trigger long-press */
const LONG_PRESS_DELAY = 550;
/** Auto-fire delay (ms) if user keeps 1 finger glued down after hold-armed cue */
const LONG_PRESS_AUTO_FIRE_EXTRA = 800;
/** Maximum allowed movement (px) during a stationary hold or tap */
const HOLD_JITTER_TOLERANCE = 48;

interface TouchPoint {
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
}

interface GestureSession {
  touches: Map<number, TouchPoint>;
  startTime: number;
  maxFingers: number;
  longPressFired: boolean;
  holdArmed: boolean;
  moved: boolean;
}

/** Subtle Web Audio click-chime signaling hold threshold reached */
function playHoldArmedCue(): void {
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
    setTimeout(() => ctx.close().catch(() => {}), 200);
  } catch {
    // Non-fatal
  }
}

function tryVibrate(ms: number): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore
    }
  }
}

export function useGestures(
  elementRef: React.RefObject<HTMLElement | null>,
  callbacks: GestureCallbacks
) {
  // Always hold latest callback in a ref so parent state renders NEVER reset touch timers!
  const onGestureRef = useRef(callbacks.onGesture);
  onGestureRef.current = callbacks.onGesture;

  const sessionRef = useRef<GestureSession | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoFireTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Multi-tap buffer (tracks consecutive taps: 1 = single, 2 = double, 3 = triple)
  const tapCountRef = useRef(0);
  const tapFingersRef = useRef(1);
  const tapDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapTimeRef = useRef(0);

  const clearHoldTimers = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (autoFireTimerRef.current) {
      clearTimeout(autoFireTimerRef.current);
      autoFireTimerRef.current = null;
    }
  }, []);

  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      e.preventDefault();
      const currentTouchCount = e.touches.length;

      if (!sessionRef.current) {
        const touchMap = new Map<number, TouchPoint>();
        for (let i = 0; i < e.touches.length; i++) {
          const t = e.touches[i];
          touchMap.set(t.identifier, {
            startX: t.clientX,
            startY: t.clientY,
            lastX: t.clientX,
            lastY: t.clientY,
          });
        }

        sessionRef.current = {
          touches: touchMap,
          startTime: Date.now(),
          maxFingers: currentTouchCount,
          longPressFired: false,
          holdArmed: false,
          moved: false,
        };

        clearHoldTimers();
        longPressTimerRef.current = setTimeout(() => {
          const session = sessionRef.current;
          if (!session || session.longPressFired || session.moved) return;

          if (session.maxFingers >= 2) {
            session.longPressFired = true;
            tryVibrate(65);
            onGestureRef.current('two-finger-long-press');
            return;
          }

          // 1-finger hold reached 550ms: give immediate cue & arm release-to-speak
          // (firing on touchend guarantees valid Chrome UserActivation for getUserMedia/vibrate!)
          session.holdArmed = true;
          tryVibrate(55);
          playHoldArmedCue();

          autoFireTimerRef.current = setTimeout(() => {
            const s = sessionRef.current;
            if (s && s.holdArmed && !s.longPressFired && !s.moved) {
              s.longPressFired = true;
              s.holdArmed = false;
              onGestureRef.current('long-press');
            }
          }, LONG_PRESS_AUTO_FIRE_EXTRA);
        }, LONG_PRESS_DELAY);
      } else {
        const session = sessionRef.current;
        for (let i = 0; i < e.touches.length; i++) {
          const t = e.touches[i];
          if (!session.touches.has(t.identifier)) {
            session.touches.set(t.identifier, {
              startX: t.clientX,
              startY: t.clientY,
              lastX: t.clientX,
              lastY: t.clientY,
            });
          }
        }
        session.maxFingers = Math.max(session.maxFingers, currentTouchCount);
      }
    },
    [clearHoldTimers]
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      e.preventDefault();
      const session = sessionRef.current;
      if (!session) return;

      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        const pt = session.touches.get(t.identifier);
        if (pt) {
          pt.lastX = t.clientX;
          pt.lastY = t.clientY;
        }
      }

      let maxDisplacement = 0;
      session.touches.forEach((pt) => {
        const d = Math.hypot(pt.lastX - pt.startX, pt.lastY - pt.startY);
        if (d > maxDisplacement) maxDisplacement = d;
      });

      if (maxDisplacement > HOLD_JITTER_TOLERANCE) {
        session.moved = true;
        session.holdArmed = false;
        clearHoldTimers();
      }
    },
    [clearHoldTimers]
  );

  const handleTouchEnd = useCallback(
    (e: TouchEvent) => {
      e.preventDefault();

      // Wait until all fingers lift off
      if (e.touches.length > 0) {
        return;
      }

      clearHoldTimers();

      const session = sessionRef.current;
      sessionRef.current = null;
      if (!session) return;

      // 1-finger hold was armed and user just lifted -> trigger immediately inside touchend!
      if (session.holdArmed && !session.longPressFired) {
        tapCountRef.current = 0;
        if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
        tryVibrate(45);
        onGestureRef.current('long-press');
        return;
      }

      // If long press already fired while holding down, consume and exit
      if (session.longPressFired) {
        tapCountRef.current = 0;
        if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
        return;
      }

      // Compute aggregate displacement across fingers
      let totalDx = 0;
      let totalDy = 0;
      let count = 0;
      let maxTravel = 0;

      session.touches.forEach((pt) => {
        const dx = pt.lastX - pt.startX;
        const dy = pt.lastY - pt.startY;
        totalDx += dx;
        totalDy += dy;
        count++;
        const dist = Math.hypot(dx, dy);
        if (dist > maxTravel) maxTravel = dist;
      });

      const avgDx = count > 0 ? totalDx / count : 0;
      const avgDy = count > 0 ? totalDy / count : 0;
      const fingers = session.maxFingers;

      // 1. Deliberate Swipe Detection
      if (maxTravel > SWIPE_THRESHOLD && Math.hypot(avgDx, avgDy) > 35) {
        tapCountRef.current = 0;
        if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);

        const isHorizontal = Math.abs(avgDx) > Math.abs(avgDy);

        if (fingers >= 3) {
          if (isHorizontal) {
            onGestureRef.current(avgDx > 0 ? 'three-finger-swipe-right' : 'three-finger-swipe-left');
          } else {
            onGestureRef.current(avgDy > 0 ? 'three-finger-swipe-down' : 'three-finger-swipe-up');
          }
        } else if (fingers === 2) {
          if (isHorizontal) {
            onGestureRef.current(avgDx > 0 ? 'two-finger-swipe-right' : 'two-finger-swipe-left');
          } else {
            onGestureRef.current(avgDy > 0 ? 'two-finger-swipe-down' : 'two-finger-swipe-up');
          }
        } else {
          if (isHorizontal) {
            onGestureRef.current(avgDx > 0 ? 'swipe-right' : 'swipe-left');
          } else {
            onGestureRef.current(avgDy > 0 ? 'swipe-down' : 'swipe-up');
          }
        }
        return;
      }

      // 2. Three-Finger Tap -> Immediate Emergency Pause
      if (fingers >= 3) {
        tapCountRef.current = 0;
        if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
        onGestureRef.current('three-finger-tap');
        return;
      }

      // 3. Two-Finger Tap & Two-Finger Double Tap
      if (fingers === 2) {
        const now = Date.now();
        const isDouble =
          tapFingersRef.current === 2 &&
          tapCountRef.current === 1 &&
          now - lastTapTimeRef.current < MULTI_TAP_WINDOW;

        if (isDouble) {
          if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
          tapCountRef.current = 0;
          tapFingersRef.current = 1;
          onGestureRef.current('two-finger-double-tap');
        } else {
          tapCountRef.current = 1;
          tapFingersRef.current = 2;
          lastTapTimeRef.current = now;

          if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
          tapDebounceTimerRef.current = setTimeout(() => {
            tapCountRef.current = 0;
            tapFingersRef.current = 1;
            onGestureRef.current('two-finger-tap');
          }, TAP_DEBOUNCE_DELAY);
        }
        return;
      }

      // 4. Single-Finger Taps (Single, Double, or Triple Emergency Tap)
      const now = Date.now();
      const inWindow =
        tapFingersRef.current === 1 &&
        tapCountRef.current > 0 &&
        now - lastTapTimeRef.current < MULTI_TAP_WINDOW;

      if (inWindow) {
        tapCountRef.current += 1;
        lastTapTimeRef.current = now;

        if (tapCountRef.current >= 3) {
          if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
          tapCountRef.current = 0;
          onGestureRef.current('three-finger-tap');
          return;
        }

        if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
        tapDebounceTimerRef.current = setTimeout(() => {
          if (tapCountRef.current === 2) {
            onGestureRef.current('double-tap');
          }
          tapCountRef.current = 0;
        }, TAP_DEBOUNCE_DELAY);
      } else {
        tapCountRef.current = 1;
        tapFingersRef.current = 1;
        lastTapTimeRef.current = now;

        if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
        tapDebounceTimerRef.current = setTimeout(() => {
          if (tapCountRef.current === 1) {
            onGestureRef.current('tap');
          }
          tapCountRef.current = 0;
        }, TAP_DEBOUNCE_DELAY);
      }
    },
    [clearHoldTimers]
  );

  const handleTouchCancel = useCallback(() => {
    const session = sessionRef.current;
    sessionRef.current = null;
    clearHoldTimers();

    // If Android OEM long-press contextmenu caused touchcancel AFTER hold was armed, still fire!
    if (session && session.holdArmed && !session.longPressFired) {
      onGestureRef.current('long-press');
    }
  }, [clearHoldTimers]);

  useEffect(() => {
    const el = elementRef.current;
    if (!el) return;

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchcancel', handleTouchCancel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchcancel', handleTouchCancel);
      if (tapDebounceTimerRef.current) clearTimeout(tapDebounceTimerRef.current);
      clearHoldTimers();
    };
  }, [elementRef, handleTouchStart, handleTouchEnd, handleTouchMove, handleTouchCancel, clearHoldTimers]);
}
