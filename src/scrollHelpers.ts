export type ScrollEvent = WheelEvent | TouchEvent;

export interface Movement {
  isHorizontal: boolean;
  delta: number;
}

export const getWheelMovement = ({
  ctrlKey,
  deltaX,
  deltaY,
  shiftKey,
}: WheelEvent): Movement | undefined => {
  if (ctrlKey || (!deltaX && !deltaY)) {
    return undefined;
  }

  if (shiftKey && deltaY) {
    // Only remap vertical input. A horizontal wheel can report deltaX alone.
    // Firefox uses the vertical delta even with horizontal trackpad noise.
    // Chromium only remaps a purely vertical wheel. WebKit reports the actual axis.
    const { userAgent } = window.navigator;
    if (/Firefox\//.test(userAgent) || (!deltaX && /(?:Chrome|Chromium)\//.test(userAgent))) {
      return { isHorizontal: true, delta: deltaY };
    }
  }

  const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY);
  return { isHorizontal, delta: isHorizontal ? deltaX : deltaY };
};

export const createTouchTracker = () => {
  let previous: Touch | undefined;
  let isHorizontal: boolean | undefined;

  const syncTouchState = (ev: TouchEvent) => {
    previous = ev.touches.length === 1 ? ev.touches[0] : undefined;
    isHorizontal = undefined;
  };

  const getTouchMovement = (ev: TouchEvent): Movement | undefined => {
    const touch = ev.touches[0];
    if (ev.touches.length !== 1 || !touch) {
      syncTouchState(ev);
      return undefined;
    }

    if (!previous || previous.identifier !== touch.identifier) {
      // A lock may mount after touchstart. The first move can be the only cancelable one.
      syncTouchState(ev);
      return { isHorizontal: false, delta: 0 };
    }

    const dx = previous.clientX - touch.clientX;
    const dy = previous.clientY - touch.clientY;
    previous = touch;

    if (!dx && !dy) {
      return undefined;
    }

    isHorizontal ??= Math.abs(dx) > Math.abs(dy);
    return { isHorizontal, delta: isHorizontal ? dx : dy };
  };

  return { getTouchMovement, syncTouchState };
};

const getWritingMode = (style: CSSStyleDeclaration) => style.writingMode || 'horizontal-tb';

const isScrollAxisReversed = (style: CSSStyleDeclaration, isHorizontal: boolean) => {
  const { direction, display } = style;
  const writingMode = getWritingMode(style);
  const isInlineAxis = writingMode === 'horizontal-tb' ? isHorizontal : !isHorizontal;
  const isRtl = direction === 'rtl';
  const isInlineReversed = writingMode === 'sideways-lr' ? !isRtl : isRtl;
  const isFlowReversed = isInlineAxis ? isInlineReversed : writingMode.endsWith('-rl');

  if (display !== 'flex' && display !== 'inline-flex') {
    return isFlowReversed;
  }

  const { flexDirection, flexWrap } = style;
  const isMainAxis = flexDirection.startsWith('column') ? !isInlineAxis : isInlineAxis;
  const isFlexReversed = isMainAxis
    ? flexDirection.endsWith('reverse')
    : flexWrap === 'wrap-reverse';

  return isFlowReversed !== isFlexReversed;
};

const canScrollElement = (
  element: Element,
  style: CSSStyleDeclaration,
  { isHorizontal, delta }: Movement,
) => {
  const overflow = isHorizontal ? style.overflowX : style.overflowY;
  if (overflow !== 'auto' && overflow !== 'scroll') {
    return false;
  }

  const max = isHorizontal
    ? element.scrollWidth - element.clientWidth
    : element.scrollHeight - element.clientHeight;
  if (max <= 0) {
    return false;
  }

  const direction = isScrollAxisReversed(style, isHorizontal) ? -1 : 1;
  const position = direction * (isHorizontal ? element.scrollLeft : element.scrollTop);

  // Only the far edge is calculated from rounded dimensions. Keep a full pixel usable.
  return direction * delta > 0 ? max - position >= 1 : position > 0;
};

const CONTAINING_BLOCK_EFFECTS = [
  'transform',
  'translate',
  'rotate',
  'scale',
  'perspective',
  'filter',
  'backdrop-filter',
] as const;

const createsContainingBlock = (style: CSSStyleDeclaration, position: 'fixed' | 'absolute') => {
  if (position === 'absolute' && style.position && style.position !== 'static') {
    return true;
  }

  if (
    style.contentVisibility === 'auto' ||
    /\b(layout|paint|strict|content)\b/.test(style.contain)
  ) {
    return true;
  }

  const { willChange } = style;
  const changes = willChange && willChange !== 'auto' ? willChange.split(/,\s*/) : undefined;

  return (
    changes?.includes('contain') ||
    CONTAINING_BLOCK_EFFECTS.some((property) => {
      const value = style.getPropertyValue(property);
      return (!!value && value !== 'none') || changes?.includes(property);
    })
  );
};

const canDragRange = (element: Element, style: CSSStyleDeclaration, isHorizontal: boolean) =>
  element instanceof HTMLInputElement &&
  element.type === 'range' &&
  isHorizontal === (getWritingMode(style) === 'horizontal-tb') &&
  !element.matches(':disabled');

export const canScroll = (
  ev: ScrollEvent,
  path: EventTarget[],
  movement: Movement,
  container: Element,
) => {
  if (!movement.delta) {
    return false;
  }

  const host = ev.currentTarget;
  let positioned: 'fixed' | 'absolute' | undefined;

  for (let i = 0; i < path.length; i += 1) {
    const node = path[i];
    if (node === document.body || node === document.documentElement) {
      break;
    }

    // Stop before an external portal host. An internal host can scroll up to the lock.
    if (node === host && !path.includes(container, i)) {
      break;
    }

    if (!(node instanceof Element)) {
      continue;
    }

    const style = window.getComputedStyle(node);
    if (i === 0 && 'touches' in ev && canDragRange(node, style, movement.isHorizontal)) {
      return true;
    }

    // Out-of-flow children skip scroll areas below their containing block.
    if (
      style.display !== 'contents' &&
      (!positioned || createsContainingBlock(style, positioned))
    ) {
      if (canScrollElement(node, style, movement)) {
        return true;
      }

      const { position } = style;
      positioned = position === 'fixed' || position === 'absolute' ? position : undefined;
    }

    if (node === container) {
      break;
    }
  }

  return false;
};
