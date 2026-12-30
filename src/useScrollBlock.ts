import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type * as React from 'react';
import { hidePageScrollBar } from './pageScrollbar';
import { acquireScrollLock } from './scrollLockManager';

export interface ScrollBlockProps {
  ref: React.RefCallback<Element>;
  onWheelCapture: React.WheelEventHandler;
  onTouchMoveCapture: React.TouchEventHandler;
}

export interface UseScrollBlockOptions extends Partial<Omit<ScrollBlockProps, 'ref'>> {
  /** Lock outside scrolling while mounted. Defaults to true. */
  enabled?: boolean;
  /** Hide the page scrollbar while the lock is active. Defaults to false. */
  hideScrollBar?: boolean;
}

interface Region {
  isMounted: boolean;
  enabled: boolean;
  hideScrollBar: boolean;
  lock?: ReturnType<typeof acquireScrollLock>;
  restoreScrollBar?: () => void;
}

const useIsomorphicEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

const syncRegion = (region: Region) => {
  const isActive = region.isMounted && region.enabled;

  if (isActive) {
    region.lock ??= acquireScrollLock();
  } else {
    region.lock?.release();
    region.lock = undefined;
  }

  if (isActive && region.hideScrollBar) {
    region.restoreScrollBar ??= hidePageScrollBar();
  } else {
    region.restoreScrollBar?.();
    region.restoreScrollBar = undefined;
  }
};

/**
 * Keep wheel and touch scrolling inside a React subtree, including its portals.
 * Spread all returned props on one DOM element. Its ref starts and releases the lock.
 * Set enabled to false while the element is hidden but still mounted.
 * Optional capture handlers run after the lock check, even when the lock is disabled.
 */
export const useScrollBlock = ({
  enabled = true,
  hideScrollBar = false,
  onWheelCapture,
  onTouchMoveCapture,
}: UseScrollBlockOptions = {}): ScrollBlockProps => {
  const regionRef = useRef<Region>({ isMounted: false, enabled: false, hideScrollBar: false });
  const handlersRef = useRef({ onWheelCapture, onTouchMoveCapture });

  useIsomorphicEffect(() => {
    handlersRef.current = { onWheelCapture, onTouchMoveCapture };
  }, [onWheelCapture, onTouchMoveCapture]);

  useIsomorphicEffect(() => {
    const region = regionRef.current;
    region.enabled = enabled;
    syncRegion(region);

    return () => {
      region.enabled = false;
      syncRegion(region);
    };
  }, [enabled]);

  useIsomorphicEffect(() => {
    const region = regionRef.current;
    region.hideScrollBar = hideScrollBar;
    syncRegion(region);

    return () => {
      region.hideScrollBar = false;
      syncRegion(region);
    };
  }, [hideScrollBar]);

  return useMemo<ScrollBlockProps>(
    () => ({
      ref: (element) => {
        const region = regionRef.current;
        region.isMounted = element !== null;
        syncRegion(region);
      },
      onWheelCapture: (ev) => {
        regionRef.current.lock?.handleCapture(ev.nativeEvent, ev.currentTarget);
        handlersRef.current.onWheelCapture?.(ev);
      },
      onTouchMoveCapture: (ev) => {
        regionRef.current.lock?.handleCapture(ev.nativeEvent, ev.currentTarget);
        handlersRef.current.onTouchMoveCapture?.(ev);
      },
    }),
    [],
  );
};
