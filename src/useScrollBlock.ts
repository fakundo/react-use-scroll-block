import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type * as React from 'react';
import { hidePageScrollBar } from './pageScrollbar';
import { acquireScrollLock } from './scrollLockManager';

export interface ScrollBlockProps {
  onWheelCapture: React.WheelEventHandler;
  onTouchMoveCapture: React.TouchEventHandler;
}

export interface UseScrollBlockOptions extends Partial<ScrollBlockProps> {
  /** Lock outside scrolling while mounted. Defaults to true. */
  enabled?: boolean;
  /** Hide the page scrollbar while the lock is active. Defaults to false. */
  hideScrollBar?: boolean;
}

const useIsomorphicEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Keep wheel and touch scrolling inside a React subtree, including its portals.
 * Spread the returned props on a DOM element and disable the lock while it is hidden.
 * Optional capture handlers run after the lock check, even when the lock is disabled.
 */
export const useScrollBlock = ({
  enabled = true,
  hideScrollBar = false,
  onWheelCapture,
  onTouchMoveCapture,
}: UseScrollBlockOptions = {}): ScrollBlockProps => {
  const lockRef = useRef<ReturnType<typeof acquireScrollLock> | undefined>(undefined);
  const handlersRef = useRef({ onWheelCapture, onTouchMoveCapture });
  const shouldHideScrollBar = enabled && hideScrollBar;

  useIsomorphicEffect(() => {
    handlersRef.current = { onWheelCapture, onTouchMoveCapture };
  }, [onWheelCapture, onTouchMoveCapture]);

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

  return useMemo<ScrollBlockProps>(
    () => ({
      onWheelCapture: (ev) => {
        lockRef.current?.handleCapture(ev.nativeEvent, ev.currentTarget);
        handlersRef.current.onWheelCapture?.(ev);
      },
      onTouchMoveCapture: (ev) => {
        lockRef.current?.handleCapture(ev.nativeEvent, ev.currentTarget);
        handlersRef.current.onTouchMoveCapture?.(ev);
      },
    }),
    [],
  );
};
