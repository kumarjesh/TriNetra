// ============================================================
// TriNetra — useGestures Hook (Blind-First Touch & Pointer Engine)
// ============================================================
// Full-screen gesture recognition designed for visually impaired users.
// - Protects timers from React re-renders via stable callback refs.
// - Auto-resets stale sessions so lost touch events can never lock gestures.
// - Supports both mobile multi-touch (TouchEvent) and desktop mouse/pen
//   holds/swipes (non-touch PointerEvent) via a single unified state machine.

import { useCallback, useEffect, useRef } from 'react';
import { SpatialAudioEngine } from '../engines/SpatialAudioEngine';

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
  onHoldArmed?: () => void;
}

/** Minimum displacement (px) for a deliberate swipe */
const SWIPE_THRESHOLD = 50;
/** Max time (ms) between taps for multi-tap detection */
const MULTI_TAP_WINDOW = 350;
/** Debounce delay (ms) to confirm single or double tap */
const TAP_DEBOUNCE_DELAY = 280;
/** Hold duration (ms) to arm 1-finger voice command or fire 2-finger settings */
const LONG_PRESS_DELAY = 500;
/** Extra hold duration (ms) before auto-firing 1-finger voice hold without release */
const LONG_PRESS_AUTO_FIRE_EXTRA = 450;
/** Maximum allowed movement (px) during a stationary hold or tap */
const HOLD_JITTER_TOLERANCE = 52;
/** Max lifetime (ms) before an orphaned touch session is considered stale */
const STALE_SESSION_MS = 5000;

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
  pointerActiveId: number | null;
}

/** Play crisp confirmation cue using the already-warm AudioContext first */
function playHoldArmedCue(): void {
  if (SpatialAudioEngine.playCueTone(560, 840, 0.12, 0.35)) {
    return;
  }
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(560, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(840, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    setTimeout(() => ctx.close().catch(() => {}), 250);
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
  callbacks: GestureCallbacks,
  disabled = false
) {
  // Always hold latest callbacks & disabled state in refs so re-renders never cancel active timers
  const onGestureRef = useRef(callbacks.onGesture);
  onGestureRef.current = callbacks.onGesture;

  const onHoldArmedRef = useRef(callbacks.onHoldArmed);
  onHoldArmedRef.current = callbacks.onHoldArmed;

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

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

  const resetAll = useCallback(() => {
    clearHoldTimers();
    if (tapDebounceTimerRef.current) {
      clearTimeout(tapDebounceTimerRef.current);
      tapDebounceTimerRef.current = null;
    }
    tapCountRef.current = 0;
    sessionRef.current = null;
  }, [clearHoldTimers]);

  // Immediately clear any in-progress touch session if overlay/settings opens
  useEffect(() => {
    if (disabled) {
      resetAll();
    }
  }, [disabled, resetAll]);

  const startHoldTimer = useCallback(() => {
    clearHoldTimers();
    longPressTimerRef.current = setTimeout(() => {
      const session = sessionRef.current;
      if (!session || session.longPressFired || session.moved || disabledRef.current) {
        return;
      }

      if (session.maxFingers >= 2) {
        session.longPressFired = true;
        tryVibrate(75);
        onGestureRef.current('two-finger-long-press');
        return;
      }

      // 1-finger hold reached 500ms: silence alerts, buzz + audible tick, and arm Voice Command
      session.holdArmed = true;
      onHoldArmedRef.current?.();
      tryVibrate(80);
      playHoldArmedCue();

      autoFireTimerRef.current = setTimeout(() => {
        const s = sessionRef.current;
        if (s && s.holdArmed && !s.longPressFired && !s.moved && !disabledRef.current) {
          s.longPressFired = true;
          s.holdArmed = false;
          onGestureRef.current('long-press');
        }
      }, LONG_PRESS_AUTO_FIRE_EXTRA);
    }, LONG_PRESS_DELAY);
  }, [clearHoldTimers]);

  const checkSessionDisplacement = useCallback(
    (session: GestureSession) => {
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

  const finalizeSession = useCallback(
    (session: GestureSession) => {
      if (disabledRef.current) return;

      // 1-finger hold was armed and user just lifted -> trigger immediately inside user release!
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
          onGestureRef.current(
            isHorizontal
              ? avgDx > 0
                ? 'three-finger-swipe-right'
                : 'three-finger-swipe-left'
              : avgDy > 0
                ? 'three-finger-swipe-down'
                : 'three-finger-swipe-up'
          );
        } else if (fingers === 2) {
          onGestureRef.current(
            isHorizontal
              ? avgDx > 0
                ? 'two-finger-swipe-right'
                : 'two-finger-swipe-left'
              : avgDy > 0
                ? 'two-finger-swipe-down'
                : 'two-finger-swipe-up'
          );
        } else {
          onGestureRef.current(
            isHorizontal
              ? avgDx > 0
                ? 'swipe-right'
                : 'swipe-left'
              : avgDy > 0
                ? 'swipe-down'
                : 'swipe-up'
          );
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
    []
  );

  // ---- Touch Handlers (Mobile Touchscreens) ----
  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      if (disabledRef.current) return;
      e.preventDefault();
      void SpatialAudioEngine.resume();

      const currentTouchCount = e.touches.length;

      // Guard against orphaned sessions (e.g. OS stole a previous touchend without touchcancel)
      if (
        sessionRef.current &&
        (currentTouchCount <= e.changedTouches.length ||
          Date.now() - sessionRef.current.startTime > STALE_SESSION_MS)
      ) {
        clearHoldTimers();
        sessionRef.current = null;
      }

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
          pointerActiveId: null,
        };

        startHoldTimer();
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
    [clearHoldTimers, startHoldTimer]
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (disabledRef.current) return;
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

      checkSessionDisplacement(session);
    },
    [checkSessionDisplacement]
  );

  const handleTouchEnd = useCallback(
    (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length > 0) {
        return;
      }

      clearHoldTimers();
      const session = sessionRef.current;
      sessionRef.current = null;
      if (!session) return;

      finalizeSession(session);
    },
    [clearHoldTimers, finalizeSession]
  );

  const handleTouchCancel = useCallback(() => {
    const session = sessionRef.current;
    sessionRef.current = null;
    clearHoldTimers();

    if (session && session.holdArmed && !session.longPressFired && !disabledRef.current) {
      tryVibrate(45);
      onGestureRef.current('long-press');
    }
  }, [clearHoldTimers]);

  // ---- Non-Touch Pointer Handlers (Desktop Mouse / Trackpad / Stylus testing) ----
  const handlePointerDown = useCallback(
    (e: PointerEvent) => {
      if (disabledRef.current || e.pointerType === 'touch' || e.button !== 0) return;
      void SpatialAudioEngine.resume();

      clearHoldTimers();
      const touchMap = new Map<number, TouchPoint>();
      touchMap.set(e.pointerId, {
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
      });

      sessionRef.current = {
        touches: touchMap,
        startTime: Date.now(),
        maxFingers: 1,
        longPressFired: false,
        holdArmed: false,
        moved: false,
        pointerActiveId: e.pointerId,
      };

      startHoldTimer();
    },
    [clearHoldTimers, startHoldTimer]
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      if (disabledRef.current || e.pointerType === 'touch') return;
      const session = sessionRef.current;
      if (!session || session.pointerActiveId !== e.pointerId) return;

      const pt = session.touches.get(e.pointerId);
      if (pt) {
        pt.lastX = e.clientX;
        pt.lastY = e.clientY;
        checkSessionDisplacement(session);
      }
    },
    [checkSessionDisplacement]
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const session = sessionRef.current;
      if (!session || session.pointerActiveId !== e.pointerId) return;

      clearHoldTimers();
      sessionRef.current = null;
      finalizeSession(session);
    },
    [clearHoldTimers, finalizeSession]
  );

  const handlePointerCancel = useCallback(
    (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const session = sessionRef.current;
      if (!session || session.pointerActiveId !== e.pointerId) return;
      handleTouchCancel();
    },
    [handleTouchCancel]
  );

  useEffect(() => {
    const el = elementRef.current;
    if (!el) return;

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchcancel', handleTouchCancel, { passive: false });
    el.addEventListener('pointerdown', handlePointerDown);
    el.addEventListener('pointermove', handlePointerMove);
    el.addEventListener('pointerup', handlePointerUp);
    el.addEventListener('pointercancel', handlePointerCancel);

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchcancel', handleTouchCancel);
      el.removeEventListener('pointerdown', handlePointerDown);
      el.removeEventListener('pointermove', handlePointerMove);
      el.removeEventListener('pointerup', handlePointerUp);
      el.removeEventListener('pointercancel', handlePointerCancel);
      resetAll();
    };
  }, [
    elementRef,
    handleTouchStart,
    handleTouchEnd,
    handleTouchMove,
    handleTouchCancel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    resetAll,
  ]);
}
