import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type * as React from 'react';
import { hidePageScrollBar } from './pageScrollbar';
import { acquireScrollLock } from './scrollLockManager';

export interface UseScrollBlockOptions {
  /** Lock outside scrolling while mounted. Defaults to true. */
  enabled?: boolean;
  /** Hide the page scrollbar while the lock is active. Defaults to false. */
  hideScrollBar?: boolean;
}

export interface ScrollBlockProps {
  onWheelCapture: React.WheelEventHandler;
  onTouchMoveCapture: React.TouchEventHandler;
}

const useIsomorphicEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Keep wheel and touch scrolling inside a React subtree, including its portals.
 * Spread the returned props on a DOM element and disable the lock while it is hidden.
 */
export const useScrollBlock = ({
  enabled = true,
  hideScrollBar = false,
}: UseScrollBlockOptions = {}): ScrollBlockProps => {
  const lockRef = useRef<ReturnType<typeof acquireScrollLock> | undefined>(undefined);
  const shouldHideScrollBar = enabled && hideScrollBar;

  useIsomorphicEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const lock = acquireScrollLock();
    lockRef.current = lock;

    return () => {
      lockRef.current = undefined;
      lock.release();
    };
  }, [enabled]);

  useIsomorphicEffect(() => {
    if (shouldHideScrollBar) {
      return hidePageScrollBar();
    }
  }, [shouldHideScrollBar]);

  return useMemo(() => {
    const handleCapture = (ev: React.WheelEvent | React.TouchEvent) => {
      lockRef.current?.handleCapture(ev.nativeEvent, ev.currentTarget);
    };

    return { onWheelCapture: handleCapture, onTouchMoveCapture: handleCapture };
  }, []);
};
