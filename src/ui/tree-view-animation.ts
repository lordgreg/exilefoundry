import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { View } from './tree-view.ts';
import { interpolateView } from './tree-view.ts';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function sameView(a: View, b: View): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

/**
 * Tree view state with a cancellable tween.
 *
 * Direct updates (wheel, drag, fit, all, focus) cancel any running step
 * transition, so a manual gesture never fights the animation. The first view
 * has to be set directly; only step changes animate.
 */
export function useAnimatedView() {
  const [view, setViewState] = useState<View | null>(null);
  const viewRef = useRef<View | null>(null);
  const frameRef = useRef<number | null>(null);

  const cancel = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const setView = useCallback<Dispatch<SetStateAction<View | null>>>((next) => {
    cancel();
    setViewState((current) => {
      const value = typeof next === 'function' ? next(current) : next;
      viewRef.current = value;
      return value;
    });
  }, [cancel]);

  const animateTo = useCallback((target: View, duration = 360) => {
    cancel();
    const from = viewRef.current;
    if (!from || sameView(from, target) || prefersReducedMotion() ||
        typeof requestAnimationFrame !== 'function') {
      setView(target);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - (1 - progress) ** 3;
      const next = interpolateView(from, target, eased);
      viewRef.current = next;
      setViewState(next);
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        frameRef.current = null;
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [cancel, setView]);

  useEffect(() => cancel, [cancel]);

  return { view, setView, animateTo };
}
