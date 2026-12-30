import { canScroll, createTouchTracker, getWheelMovement } from './scrollHelpers';
import type { Movement, ScrollEvent } from './scrollHelpers';

const MANAGER = Symbol.for('react-use-scroll-block.manager.v1');
const CAPTURE_OPTIONS = { capture: true, passive: false };

type CaptureHandler = (ev: ScrollEvent, container: Element) => void;

interface ScrollRequest {
  path: EventTarget[];
  movement: Movement;
  isAllowed?: boolean;
  listenerTarget?: EventTarget;
  handleCaptureStep: EventListener;
}

const removeCaptureListener = (request: ScrollRequest, ev: Event) => {
  request.listenerTarget?.removeEventListener(ev.type, request.handleCaptureStep, true);
};

const trackScroll = (ev: ScrollEvent, movement: Movement, pending: Map<Event, ScrollRequest>) => {
  const path = ev.composedPath();
  let index = path.length - 1;

  // Follow capture until React identifies the region or propagation stops.
  // A nested dispatch must not consume the listener for the original event.
  const handleCaptureStep = (current: Event) => {
    if (current !== ev) {
      return;
    }

    removeCaptureListener(request, ev);
    if (ev.defaultPrevented) {
      pending.delete(ev);
      return;
    }

    const listenerTarget = path[--index];
    if (request.isAllowed === undefined && !ev.cancelBubble && listenerTarget) {
      request.listenerTarget = listenerTarget;
      listenerTarget.addEventListener(ev.type, handleCaptureStep, CAPTURE_OPTIONS);
      return;
    }

    pending.delete(ev);
    if (!request.isAllowed) {
      ev.preventDefault();
    }
  };

  const request: ScrollRequest = { path, movement, handleCaptureStep };
  pending.set(ev, request);
  handleCaptureStep(ev);
};

const createManager = () => {
  const stack: CaptureHandler[] = [];
  const pending = new Map<Event, ScrollRequest>();
  const { getTouchMovement, syncTouchState } = createTouchTracker();
  const controller = new AbortController();
  const captureOptions = { ...CAPTURE_OPTIONS, signal: controller.signal };
  const passiveOptions = { ...captureOptions, passive: true };

  const handleScrollInput = (ev: ScrollEvent) => {
    // A native stopImmediatePropagation can interrupt the previous capture.
    if (pending.size) {
      pending.forEach((request, event) => {
        if (event === ev || event.eventPhase === Event.NONE) {
          removeCaptureListener(request, event);
          pending.delete(event);
        }
      });
    }

    // Keep tracking touch coordinates even when the browser owns the gesture.
    const canCancel = ev.cancelable && !ev.defaultPrevented;
    const isWheel = 'deltaX' in ev;
    if (isWheel && !canCancel) {
      return;
    }

    const movement = isWheel ? getWheelMovement(ev) : getTouchMovement(ev);
    if (movement && canCancel) {
      trackScroll(ev, movement, pending);
    }
  };

  window.addEventListener('touchstart', syncTouchState, passiveOptions);
  window.addEventListener('touchend', syncTouchState, passiveOptions);
  window.addEventListener('touchcancel', syncTouchState, passiveOptions);
  window.addEventListener('touchmove', handleScrollInput, captureOptions);
  window.addEventListener('wheel', handleScrollInput, captureOptions);

  const acquire = () => {
    const handleCapture: CaptureHandler = (ev, container) => {
      if (stack[stack.length - 1] !== handleCapture) {
        return;
      }

      const request = pending.get(ev);
      if (request && !ev.defaultPrevented) {
        request.isAllowed = canScroll(ev, request.path, request.movement, container);
      }
    };

    stack.push(handleCapture);

    const release = () => {
      const index = stack.indexOf(handleCapture);
      if (index < 0) {
        return;
      }

      stack.splice(index, 1);
      if (!stack.length) {
        controller.abort();
        pending.forEach(removeCaptureListener);
        pending.clear();
        delete (document as ScrollDocument)[MANAGER];
      }
    };

    return { handleCapture, release };
  };

  return { acquire };
};

// Both package entry points and duplicate bundles must share a single lock stack.
type ScrollDocument = Document & { [MANAGER]?: ReturnType<typeof createManager> };

export const acquireScrollLock = () => {
  const manager = ((document as ScrollDocument)[MANAGER] ??= createManager());
  return manager.acquire();
};
