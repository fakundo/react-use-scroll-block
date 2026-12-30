import { StrictMode, Suspense, useCallback, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPortal } from 'react-dom';
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useScrollBlock, type UseScrollBlockOptions } from '../src';

const Region = ({ enabled, children }: { enabled?: boolean; children: React.ReactNode }) => {
  const scrollProps = useScrollBlock({ enabled });
  return <div {...scrollProps}>{children}</div>;
};

const setSize = (element: HTMLElement, scrollHeight = 300) => {
  Object.defineProperties(element, {
    clientHeight: { value: 100 },
    scrollHeight: { value: scrollHeight },
    clientWidth: { value: 100 },
    scrollWidth: { value: 300 },
  });
};

const wheel = (element: HTMLElement, deltaY: number, deltaX = 0) =>
  fireEvent.wheel(element, { deltaY, deltaX, cancelable: true });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useScrollBlock', () => {
  it('locks only while the panel is mounted and enabled', () => {
    const Panel = ({ open, enabled = true }: { open: boolean; enabled?: boolean }) => {
      const props = useScrollBlock({ enabled, hideScrollBar: true });
      return open ? <div {...props}>Panel</div> : null;
    };
    const { rerender, unmount } = render(<Panel open={false} />, { wrapper: StrictMode });
    const { style } = document.documentElement;

    expect(wheel(document.body, 40)).toBe(true);
    expect(style.overflow).toBe('');

    const listen = vi.spyOn(window, 'addEventListener');
    rerender(<Panel open enabled={false} />);
    expect(listen.mock.calls.some(([event]) => event === 'wheel')).toBe(false);
    expect(wheel(document.body, 40)).toBe(true);
    expect(style.overflow).toBe('');

    rerender(<Panel open />);
    expect(wheel(document.body, 40)).toBe(false);
    expect(style.overflow).toBe('hidden');

    rerender(<Panel open={false} />);
    expect(wheel(document.body, 40)).toBe(true);
    expect(style.overflow).toBe('');

    rerender(<Panel open />);
    expect(wheel(document.body, 40)).toBe(false);
    expect(style.overflow).toBe('hidden');

    unmount();
    expect(wheel(document.body, 40)).toBe(true);
    expect(style.overflow).toBe('');
  });

  it.each([false, true])(
    'hydrates the server element in place (hideScrollBar: %s)',
    (hideScrollBar) => {
      const Content = () => <div {...useScrollBlock({ hideScrollBar })}>Content</div>;
      const container = document.createElement('div');
      container.innerHTML = '<div>Content</div>';
      document.body.appendChild(container);
      const element = container.firstChild;
      const { unmount } = render(<Content />, { container, hydrate: true });

      expect(container.firstChild).toBe(element);
      expect(document.documentElement.style.overflow).toBe(hideScrollBar ? 'hidden' : '');
      expect(wheel(document.body, 40)).toBe(false);
      unmount();
      expect(document.documentElement.style.overflow).toBe('');
      expect(wheel(document.body, 40)).toBe(true);
    },
  );

  it('keeps the ref and handlers stable and releases the lock when the owner unmounts', () => {
    const { result, rerender, unmount } = renderHook(
      (options: UseScrollBlockOptions) => useScrollBlock(options),
      { initialProps: {} },
    );
    const props = result.current;
    expect(Object.keys(props).sort()).toEqual(['onTouchMoveCapture', 'onWheelCapture', 'ref']);
    expect(wheel(document.body, 40)).toBe(true);

    render(<div {...props}>Panel</div>);
    expect(wheel(document.body, 40)).toBe(false);

    const onWheelCapture = vi.fn<React.WheelEventHandler>();
    rerender({ enabled: false, onWheelCapture });
    expect(result.current).toBe(props);
    wheel(screen.getByText('Panel'), 40);
    expect(onWheelCapture).toHaveBeenCalledOnce();
    expect(wheel(document.body, 40)).toBe(true);

    rerender({ enabled: true, hideScrollBar: true });
    expect(result.current).toBe(props);
    wheel(screen.getByText('Panel'), 40);
    expect(onWheelCapture).toHaveBeenCalledOnce();
    expect(wheel(document.body, 40)).toBe(false);
    expect(document.documentElement.style.overflow).toBe('hidden');

    unmount();
    expect(wheel(document.body, 40)).toBe(true);
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('supports combining the panel ref with a consumer ref', () => {
    const consumerRef = vi.fn<React.RefCallback<HTMLDivElement>>();
    const Panel = () => {
      const { ref, ...props } = useScrollBlock();
      const setRef = useCallback(
        (element: HTMLDivElement | null) => {
          consumerRef(element);
          ref(element);
        },
        [ref],
      );

      return (
        <div {...props} ref={setRef}>
          Panel
        </div>
      );
    };
    const { unmount } = render(<Panel />);

    expect(consumerRef).toHaveBeenLastCalledWith(screen.getByText('Panel'));
    expect(wheel(document.body, 40)).toBe(false);
    unmount();
    expect(consumerRef).toHaveBeenLastCalledWith(null);
    expect(wheel(document.body, 40)).toBe(true);
  });

  it('stops at the React boundary, even when a DOM ancestor could scroll', () => {
    render(
      <div data-testid="outside" style={{ overflowY: 'auto' }}>
        <Region>
          <div data-testid="inside" style={{ overflowY: 'auto' }}>
            <span>Row</span>
          </div>
        </Region>
      </div>,
    );
    const inside = screen.getByTestId('inside');
    const row = screen.getByText('Row');
    setSize(screen.getByTestId('outside'));
    setSize(inside);

    expect(wheel(row, -1)).toBe(false);
    expect(wheel(row, 1)).toBe(true);
    inside.scrollTop = 199.75;
    expect(wheel(row, 1)).toBe(false);
    expect(wheel(row, -1)).toBe(true);
  });

  it('accounts for rounding at a fractional scroll boundary', () => {
    render(
      <Region>
        <div style={{ overflowY: 'auto' }}>List</div>
      </Region>,
    );
    const list = screen.getByText('List');
    setSize(list, 580);
    list.scrollTop = 479.09;
    expect(wheel(list, 10)).toBe(false);
    expect(wheel(list, -10)).toBe(true);
  });

  it.each([1, 2, 200])('keeps the first and last pixel usable over a %ipx range', (max) => {
    render(
      <Region>
        <div style={{ overflowY: 'auto' }}>List</div>
      </Region>,
    );
    const list = screen.getByText('List');
    setSize(list, 100 + max);
    list.scrollTop = max - 1;
    expect(wheel(list, 1)).toBe(true);
    list.scrollTop = 1;
    expect(wheel(list, -1)).toBe(true);
    list.scrollTop = max;
    expect(wheel(list, 1)).toBe(false);
  });

  it('skips an intermediate scroll area below the containing block', () => {
    render(
      <Region>
        <div data-testid="outer" style={{ overflowY: 'auto', position: 'relative' }}>
          <div data-testid="inner" style={{ overflowY: 'auto' }}>
            <div style={{ position: 'absolute' }}>Overlay</div>
          </div>
        </div>
      </Region>,
    );
    const outer = screen.getByTestId('outer');
    const inner = screen.getByTestId('inner');
    const overlay = screen.getByText('Overlay');
    setSize(outer);
    setSize(inner);
    expect(wheel(overlay, 10)).toBe(true);
    outer.scrollTop = 200;
    expect(wheel(overlay, 10)).toBe(false);
    inner.style.position = 'relative';
    expect(wheel(overlay, 10)).toBe(true);
    overlay.style.position = 'fixed';
    expect(wheel(overlay, 10)).toBe(false);
    inner.style.willChange = 'opacity, transform';
    expect(wheel(overlay, 10)).toBe(true);
    inner.style.willChange = 'transform-origin';
    expect(wheel(overlay, 10)).toBe(false);
    inner.style.contain = 'paint';
    expect(wheel(overlay, 10)).toBe(true);
  });

  it('keeps a display: contents lock boundary even when its parent can scroll', () => {
    const Panel = () => (
      <div {...useScrollBlock()} style={{ display: 'contents' }}>
        <span>Row</span>
      </div>
    );
    render(
      <div data-testid="outside" style={{ overflowY: 'auto' }}>
        <Panel />
      </div>,
    );
    setSize(screen.getByTestId('outside'));
    expect(wheel(screen.getByText('Row'), 10)).toBe(false);
  });

  it('allows an outer scrollable ancestor inside the lock when the inner one reaches its edge', () => {
    render(
      <Region>
        <div data-testid="outer" style={{ overflowY: 'scroll' }}>
          <div data-testid="inner" style={{ overflowY: 'auto' }} />
        </div>
      </Region>,
    );
    const outer = screen.getByTestId('outer');
    const inner = screen.getByTestId('inner');
    setSize(outer);
    setSize(inner);
    inner.scrollTop = 200;
    expect(wheel(inner, 10)).toBe(true);
    outer.scrollTop = 200;
    expect(wheel(inner, 10)).toBe(false);
    inner.style.overflowY = 'hidden';
    outer.style.overflowY = 'clip';
    expect(wheel(inner, -10)).toBe(false);
  });

  it('does not scroll the external host of a custom portal', () => {
    const host = render(<div data-testid="host" style={{ overflowY: 'auto' }} />).getByTestId(
      'host',
    );
    render(
      <Region>
        {createPortal(<div data-testid="list" style={{ overflowY: 'auto' }} />, host)}
      </Region>,
    );
    const list = screen.getByTestId('list');
    setSize(host);
    setSize(list);
    expect(wheel(list, 10)).toBe(true);
    list.scrollTop = 200;
    expect(wheel(list, 10)).toBe(false);
  });

  it('allows only the active React subtree, including its portal, and restores the previous lock', () => {
    const fixture = (enabled: boolean) => (
      <StrictMode>
        <Region>
          <div data-testid="parent" style={{ overflowY: 'auto' }} />
          <Region enabled={enabled}>
            {createPortal(<div data-testid="child" style={{ overflowY: 'auto' }} />, document.body)}
          </Region>
        </Region>
        {createPortal(<div data-testid="other" style={{ overflowY: 'auto' }} />, document.body)}
      </StrictMode>
    );
    const { rerender, unmount } = render(fixture(false));
    const parent = screen.getByTestId('parent');
    const child = screen.getByTestId('child');
    const other = screen.getByTestId('other');
    [parent, child, other].forEach((el) => setSize(el));

    expect(wheel(parent, 10)).toBe(true);
    expect(wheel(other, 10)).toBe(false);
    rerender(fixture(true));
    rerender(fixture(true));
    expect(wheel(parent, 10)).toBe(false);
    expect(wheel(child, 10)).toBe(true);
    expect(wheel(other, 10)).toBe(false);
    rerender(fixture(false));
    expect(wheel(parent, 10)).toBe(true);
    unmount();
    expect(wheel(document.body, 10)).toBe(true);
  });

  it.each([false, true])(
    'uses enabled to choose the active panel when both open together (portal: %s)',
    (portal) => {
      const fixture = (innerOpen: boolean) => {
        const child = (
          <Region enabled={innerOpen}>
            <div data-testid="inner" style={{ overflowY: 'auto' }} />
          </Region>
        );

        return (
          <StrictMode>
            <Region enabled={!innerOpen}>
              <div data-testid="outer" style={{ overflowY: 'auto' }} />
              {portal ? createPortal(child, document.body) : child}
            </Region>
          </StrictMode>
        );
      };
      const { rerender } = render(fixture(true));
      const outer = screen.getByTestId('outer');
      const inner = screen.getByTestId('inner');
      setSize(outer);
      setSize(inner);

      expect(wheel(outer, 10)).toBe(false);
      expect(wheel(inner, 10)).toBe(true);
      rerender(fixture(false));
      expect(wheel(outer, 10)).toBe(true);
      expect(wheel(document.body, 10)).toBe(false);
      rerender(fixture(true));
      expect(wheel(outer, 10)).toBe(false);
      expect(wheel(inner, 10)).toBe(true);
    },
  );

  it('gives a later activation priority even when it contains the previous region', () => {
    const fixture = (outerEnabled: boolean) => (
      <StrictMode>
        <Region enabled={outerEnabled}>
          <div data-testid="outer" style={{ overflowY: 'auto' }} />
          <Region>Inner</Region>
        </Region>
      </StrictMode>
    );
    const { rerender } = render(fixture(false));
    const outer = screen.getByTestId('outer');
    setSize(outer);

    expect(wheel(outer, 10)).toBe(false);
    rerender(fixture(true));
    expect(wheel(outer, 10)).toBe(true);
    rerender(fixture(false));
    expect(wheel(outer, 10)).toBe(false);
  });

  it('releases the middle lock without changing the active one', () => {
    const fixture = (middle: boolean, last: boolean) => (
      <>
        <Region>
          <div data-testid="first" style={{ overflowY: 'auto' }} />
        </Region>
        <Region enabled={middle}>
          <div data-testid="middle" style={{ overflowY: 'auto' }} />
        </Region>
        <Region enabled={last}>
          <div data-testid="last" style={{ overflowY: 'auto' }} />
        </Region>
      </>
    );
    const { rerender } = render(fixture(true, true));
    const first = screen.getByTestId('first');
    const middle = screen.getByTestId('middle');
    const last = screen.getByTestId('last');
    [first, middle, last].forEach((el) => setSize(el));

    rerender(fixture(false, true));
    expect(wheel(first, 10)).toBe(false);
    expect(wheel(last, 10)).toBe(true);
    rerender(fixture(false, false));
    expect(wheel(first, 10)).toBe(true);
    expect(wheel(middle, 10)).toBe(false);
  });

  it('gives a separate modal priority only when it acquires a lock', () => {
    const fixture = (opened: boolean) => (
      <>
        <Region>
          <div
            data-testid="parent"
            style={{ overflowY: 'auto' }}
            onWheel={(ev) => ev.stopPropagation()}
          />
        </Region>
        {createPortal(
          <Region enabled={opened}>
            <div role="dialog" aria-modal tabIndex={-1} style={{ overflowY: 'auto' }} />
          </Region>,
          document.body,
        )}
      </>
    );
    const { rerender } = render(fixture(false));
    const parent = screen.getByTestId('parent');
    setSize(parent);
    const modal = screen.getByRole('dialog');
    setSize(modal);
    modal.focus();
    expect(wheel(modal, 10)).toBe(false);
    expect(wheel(parent, 10)).toBe(true);
    rerender(fixture(true));
    expect(wheel(modal, 10)).toBe(true);
    expect(wheel(modal, -10)).toBe(false);
    expect(wheel(parent, 10)).toBe(false);
    rerender(fixture(false));
    expect(wheel(parent, 10)).toBe(true);
  });

  it('keeps a lock started inside an existing modal scoped to its own subtree', () => {
    render(
      <div role="dialog" aria-modal tabIndex={-1} style={{ overflowY: 'auto' }}>
        <Region>
          <div data-testid="inner" style={{ overflowY: 'auto' }} />
        </Region>
      </div>,
    );
    const modal = screen.getByRole('dialog');
    const inner = screen.getByTestId('inner');
    setSize(modal);
    setSize(inner);
    modal.focus();
    expect(wheel(modal, 10)).toBe(false);
    expect(wheel(inner, 10)).toBe(true);
  });

  it('checks horizontal scroll in RTL and leaves zoom gestures alone', () => {
    render(
      <Region>
        <div data-testid="rtl" style={{ overflowX: 'auto', direction: 'rtl' }} />
      </Region>,
    );
    const rtl = screen.getByTestId('rtl');
    setSize(rtl);
    expect(wheel(rtl, 0, 10)).toBe(false);
    expect(wheel(rtl, 0, -10)).toBe(true);
    rtl.scrollLeft = -200;
    expect(wheel(rtl, 0, -10)).toBe(false);
    expect(wheel(rtl, 0, 10)).toBe(true);
    expect(fireEvent.wheel(document.body, { ctrlKey: true, deltaY: 10, cancelable: true })).toBe(
      true,
    );
    expect(fireEvent.touchMove(document.body, { touches: [{}, {}], cancelable: true })).toBe(true);
  });

  it('keeps a pure horizontal delta on Shift + wheel in Firefox', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Firefox/145.0');
    render(
      <Region>
        <div data-testid="row" style={{ overflowX: 'auto' }} />
      </Region>,
    );
    const row = screen.getByTestId('row');
    setSize(row);
    const shiftWheel = () =>
      fireEvent.wheel(row, { shiftKey: true, deltaX: 20, deltaY: 0, cancelable: true });

    expect(shiftWheel()).toBe(true);
    row.scrollLeft = 200;
    expect(shiftWheel()).toBe(false);
  });

  it('tracks touch reversals inside and outside the lock', () => {
    render(
      <Region>
        <div data-testid="viewport" style={{ overflowY: 'auto' }} />
      </Region>,
    );
    const viewport = screen.getByTestId('viewport');
    setSize(viewport);
    const start = (node: HTMLElement) =>
      fireEvent.touchStart(node, { touches: [{ clientX: 0, clientY: 100 }] });
    const move = (node: HTMLElement, clientY: number) =>
      fireEvent.touchMove(node, { touches: [{ clientX: 0, clientY }], cancelable: true });

    start(viewport);
    expect(move(viewport, 60)).toBe(true);
    expect(move(viewport, 80)).toBe(false);
    start(document.body);
    expect(move(document.body, 20)).toBe(false);
  });

  it.each([undefined, 'vertical-lr', 'vertical-rl'] as const)(
    'allows dragging a range only along its axis (writing-mode: %s)',
    (writingMode) => {
      render(
        <Region>
          <input type="range" style={{ writingMode }} />
        </Region>,
      );
      const slider = screen.getByRole('slider');
      const drag = (clientX: number, clientY: number) => {
        fireEvent.touchStart(slider, { touches: [{ clientX: 0, clientY: 0 }] });
        return fireEvent.touchMove(slider, { touches: [{ clientX, clientY }], cancelable: true });
      };

      expect(drag(40, 0)).toBe(writingMode === undefined);
      expect(drag(0, 40)).toBe(writingMode !== undefined);
    },
  );

  it.each(['input', 'fieldset'])('uses the parent scroll area for a range disabled by %s', (by) => {
    render(
      <Region>
        <div data-testid="list" style={{ overflowY: 'auto' }}>
          <fieldset disabled={by === 'fieldset'}>
            <input type="range" disabled={by === 'input'} style={{ writingMode: 'vertical-lr' }} />
          </fieldset>
        </div>
      </Region>,
    );
    const list = screen.getByTestId('list');
    const slider = screen.getByRole('slider');
    setSize(list);
    const swipe = () => {
      fireEvent.touchStart(slider, { touches: [{ clientX: 0, clientY: 100 }] });
      return fireEvent.touchMove(slider, {
        touches: [{ clientX: 0, clientY: 60 }],
        cancelable: true,
      });
    };

    expect(swipe()).toBe(true);
    list.scrollTop = 200;
    expect(swipe()).toBe(false);
  });

  it('keeps the first axis for a swipe and resets it when a finger changes', () => {
    render(
      <Region>
        <div data-testid="viewport" style={{ overflowY: 'auto' }} />
      </Region>,
    );
    const viewport = screen.getByTestId('viewport');
    setSize(viewport);
    const point = (identifier: number, clientX: number, clientY: number) => ({
      identifier,
      clientX,
      clientY,
    });
    const move = (...touches: ReturnType<typeof point>[]) =>
      fireEvent.touchMove(viewport, { touches, cancelable: true });

    fireEvent.touchStart(viewport, { touches: [point(1, 50, 100)] });
    expect(move(point(1, 48, 70))).toBe(true);
    expect(move(point(1, 30, 65))).toBe(true);
    expect(move(point(1, 30, 70))).toBe(false);
    const pinch = [point(1, 30, 70), point(2, 200, 200)];
    fireEvent.touchStart(viewport, { touches: pinch });
    expect(move(...pinch)).toBe(true);
    fireEvent.touchEnd(viewport, { touches: [pinch[1]] });
    expect(move(point(2, 200, 160))).toBe(true);
    fireEvent.touchCancel(viewport, { touches: [] });
    fireEvent.touchStart(viewport, { touches: [point(3, 80, 80)] });
    expect(move(point(3, 50, 79))).toBe(false);
  });

  it('does not measure elements for zoom or non-cancelable events', () => {
    render(<Region>Zoom</Region>);
    const target = screen.getByText('Zoom');
    const measure = vi.fn<() => number>(() => 300);
    Object.defineProperty(target, 'scrollHeight', { get: measure });
    expect(fireEvent.wheel(target, { ctrlKey: true, deltaY: 10, cancelable: true })).toBe(true);
    expect(fireEvent.wheel(target, { deltaY: 10, cancelable: false })).toBe(true);
    expect(measure).not.toHaveBeenCalled();
  });

  it('skips wheel deltas for events it cannot cancel', () => {
    render(<Region>List</Region>);
    const readDelta = vi.fn<() => number>(() => 20);

    [false, true].forEach((cancelable) => {
      const event = new WheelEvent('wheel', { cancelable });
      Object.defineProperty(event, 'deltaY', { get: readDelta });
      if (cancelable) {
        event.preventDefault();
      }
      window.dispatchEvent(event);
    });

    expect(readDelta).not.toHaveBeenCalled();
  });

  it('updates the last touch position even on non-cancelable moves', () => {
    render(
      <Region>
        <div data-testid="list" style={{ overflowY: 'auto' }} />
      </Region>,
    );
    const list = screen.getByTestId('list');
    setSize(list);
    const point = (clientY: number) => [{ clientX: 0, clientY }];

    fireEvent.touchStart(list, { touches: point(100) });
    fireEvent.touchMove(list, { touches: point(50), cancelable: false });
    expect(fireEvent.touchMove(list, { touches: point(80), cancelable: true })).toBe(false);
  });

  it('reads styles once per visited element and stops at the first available scroller', () => {
    render(
      <Region>
        <div data-testid="outer" style={{ overflowY: 'auto' }}>
          <div data-testid="inner" style={{ overflowY: 'auto' }} />
        </div>
      </Region>,
    );
    const outer = screen.getByTestId('outer');
    const inner = screen.getByTestId('inner');
    setSize(outer);
    setSize(inner);
    const read = vi.spyOn(window, 'getComputedStyle');

    expect(wheel(inner, 30)).toBe(true);
    expect(read.mock.calls.map(([element]) => element)).toEqual([inner]);

    inner.style.overflowY = 'hidden';
    read.mockClear();
    expect(wheel(inner, 30)).toBe(true);
    expect(read.mock.calls.map(([element]) => element)).toEqual([inner, outer]);
  });

  it('stops tracing a wheel canceled on the way to the React root', () => {
    const { container } = render(<Region>List</Region>);
    const list = screen.getByText('List');
    const listen = vi.spyOn(container, 'addEventListener');
    const readStyle = vi.spyOn(window, 'getComputedStyle');
    document.addEventListener('wheel', (ev) => ev.preventDefault(), {
      capture: true,
      passive: false,
      once: true,
    });

    expect(wheel(list, 10)).toBe(false);
    expect(listen).not.toHaveBeenCalled();
    expect(readStyle).not.toHaveBeenCalled();

    expect(wheel(list, 10)).toBe(false);
    expect(readStyle).toHaveBeenCalledWith(list);
  });

  it('needs capture to reach the region before a React ancestor stops propagation', () => {
    const stop = (ev: React.UIEvent) => ev.stopPropagation();
    const fixture = (capture: boolean) => (
      <div
        onWheelCapture={capture ? stop : undefined}
        onTouchMoveCapture={capture ? stop : undefined}
        onWheel={stop}
        onTouchMove={stop}
      >
        <Region>
          <div style={{ overflowY: 'auto' }}>List</div>
        </Region>
      </div>
    );
    const { rerender } = render(fixture(true));
    const list = screen.getByText('List');
    setSize(list);
    const swipe = () => {
      fireEvent.touchStart(list, { touches: [{ clientX: 0, clientY: 100 }] });
      return fireEvent.touchMove(list, {
        touches: [{ clientX: 0, clientY: 60 }],
        cancelable: true,
      });
    };

    expect(wheel(list, 10)).toBe(false);
    expect(swipe()).toBe(false);
    rerender(fixture(false));
    expect(wheel(list, 10)).toBe(true);
    expect(swipe()).toBe(true);
  });

  it('enforces the boundary even when React stops propagation during capture', () => {
    const stop = vi.fn<React.UIEventHandler>((ev) => ev.stopPropagation());
    const { unmount } = render(
      <>
        <Region>
          <div data-testid="inside" onWheelCapture={stop} style={{ overflowY: 'auto' }} />
        </Region>
        <div onWheelCapture={stop} onTouchMoveCapture={stop} style={{ overflowY: 'auto' }}>
          Background
        </div>
      </>,
    );
    const inside = screen.getByTestId('inside');
    const outside = screen.getByText('Background');
    setSize(inside);
    setSize(outside);
    expect(wheel(inside, 10)).toBe(true);
    expect(wheel(inside, -10)).toBe(false);
    expect(wheel(outside, 10)).toBe(false);
    fireEvent.touchStart(outside, { touches: [{ clientX: 0, clientY: 100 }] });
    expect(
      fireEvent.touchMove(outside, { touches: [{ clientX: 0, clientY: 50 }], cancelable: true }),
    ).toBe(false);
    expect(stop).toHaveBeenCalledTimes(4);
    unmount();
    expect(wheel(document.body, 10)).toBe(true);
  });

  it('blocks scroll at the edge without swallowing a child wheel handler', () => {
    const onWheel = vi.fn<React.WheelEventHandler>((ev) => ev.stopPropagation());
    render(
      <Region>
        <div onWheel={onWheel}>Static</div>
      </Region>,
    );
    expect(wheel(screen.getByText('Static'), 10)).toBe(false);
    expect(onWheel).toHaveBeenCalledOnce();
  });

  it('stops adding temporary listeners at the React handler and removes them after each event', () => {
    const { unmount } = render(
      <Region>
        <div>Row</div>
      </Region>,
    );
    const row = screen.getByText('Row');
    const onRow = vi.spyOn(row, 'addEventListener');
    const onDocument = vi.spyOn(document, 'addEventListener');
    const offDocument = vi.spyOn(document, 'removeEventListener');

    expect(wheel(row, 10)).toBe(false);
    expect(wheel(row, 20)).toBe(false);
    expect(onRow).not.toHaveBeenCalled();
    const listeners = onDocument.mock.calls.filter(([name]) => name === 'wheel');
    expect(listeners).toHaveLength(2);
    listeners.forEach(([, handler, options]) => {
      expect(options).toEqual({ capture: true, passive: false });
      expect(offDocument).toHaveBeenCalledWith('wheel', handler, true);
    });
    unmount();
    expect(wheel(row, 10)).toBe(true);
  });

  it.each([true, false])('keeps nested wheel events independent (ctrlKey: %s)', (ctrlKey) => {
    render(
      <Region>
        <div style={{ overflowY: 'auto' }}>List</div>
      </Region>,
    );
    const list = screen.getByText('List');
    setSize(list);
    const nested = new WheelEvent('wheel', {
      ctrlKey,
      deltaY: 20,
      bubbles: true,
      cancelable: true,
    });
    document.addEventListener('wheel', () => list.dispatchEvent(nested), {
      capture: true,
      once: true,
    });

    expect(wheel(document.body, 20)).toBe(false);
    expect(nested.defaultPrevented).toBe(false);
    expect(wheel(list, 20)).toBe(true);
  });

  it('cleans up interrupted capture on the next event and on unmount', () => {
    const { unmount } = render(<Region>List</Region>);
    const onDocument = vi.spyOn(document, 'addEventListener');
    const offDocument = vi.spyOn(document, 'removeEventListener');
    const interrupt = () => {
      document.addEventListener('wheel', (ev) => ev.stopImmediatePropagation(), {
        capture: true,
        once: true,
      });
      wheel(document.body, 10);
      return onDocument.mock.calls.at(-1)?.[1];
    };

    const first = interrupt();
    expect(wheel(document.body, 10)).toBe(false);
    expect(offDocument).toHaveBeenCalledWith('wheel', first, true);
    const second = interrupt();
    unmount();
    expect(offDocument).toHaveBeenCalledWith('wheel', second, true);
    expect(wheel(document.body, 10)).toBe(true);
  });

  it('does not trust focus or aria-controls to grant a different tree scroll access', () => {
    const fixture = (open: boolean) => (
      <>
        <Region>
          {createPortal(
            <div data-testid="original" style={{ overflowY: 'auto' }} />,
            document.body,
          )}
        </Region>
        {open && (
          <div role="dialog" aria-modal>
            <button aria-controls="external">Focus</button>
          </div>
        )}
        <div data-testid="background" style={{ overflowY: 'auto' }}>
          <div id="external">List</div>
        </div>
      </>
    );
    const { rerender } = render(fixture(false));
    rerender(fixture(true));
    setSize(screen.getByTestId('background'));
    setSize(screen.getByTestId('original'));
    screen.getByText('Focus').focus();

    expect(wheel(screen.getByText('List'), 30)).toBe(false);
    expect(wheel(screen.getByTestId('original'), 30)).toBe(true);
  });

  it('keeps the previous portal locked while a second region is active', () => {
    const tree = (open: boolean) => (
      <>
        <Region>
          {createPortal(<div data-testid="old" style={{ overflowY: 'auto' }} />, document.body)}
        </Region>
        <Region enabled={open}>
          {createPortal(<div data-testid="new" style={{ overflowY: 'auto' }} />, document.body)}
        </Region>
      </>
    );
    const { rerender } = render(tree(false));
    const first = screen.getByTestId('old');
    const second = screen.getByTestId('new');
    setSize(first);
    setSize(second);
    rerender(tree(true));

    expect(wheel(first, 20)).toBe(false);
    expect(wheel(second, 20)).toBe(true);
    rerender(tree(false));
    expect(wheel(first, 20)).toBe(true);
  });

  it('keeps scrolling up to the lock when its portal host is inside the lock', () => {
    const WithHost = () => {
      const [host, setHost] = useState<HTMLDivElement | null>(null);
      return (
        <div {...useScrollBlock()} data-testid="scroll" style={{ overflowY: 'auto' }}>
          <div ref={setHost} />
          {host && createPortal(<div>Portal row</div>, host)}
        </div>
      );
    };
    render(<WithHost />);
    const scroll = screen.getByTestId('scroll');
    setSize(scroll);
    expect(wheel(screen.getByText('Portal row'), 10)).toBe(true);
    scroll.scrollTop = 200;
    expect(wheel(screen.getByText('Portal row'), 10)).toBe(false);
  });

  it('waits for the React handler inside an open shadow root', () => {
    const { container } = render(<div data-testid="shadow-host" />);
    const host = screen.getByTestId('shadow-host');
    const shadow = host.attachShadow({ mode: 'open' });
    render(<Region>{createPortal(<div style={{ overflowY: 'auto' }}>Rows</div>, shadow)}</Region>);
    const row = shadow.firstElementChild!;
    setSize(row as HTMLElement);
    const scroll = () => fireEvent.wheel(row, { deltaY: 10, cancelable: true, composed: true });
    expect(scroll()).toBe(true);
    row.scrollTop = 200;
    expect(scroll()).toBe(false);
    expect(wheel(container, 10)).toBe(false);
  });

  it.each(['column-reverse', 'row-reverse'] as const)(
    'checks both edges in %s lists',
    (flexDirection) => {
      render(
        <Region>
          <div style={{ display: 'flex', flexDirection, overflowX: 'auto', overflowY: 'auto' }}>
            List
          </div>
        </Region>,
      );
      const list = screen.getByText('List');
      setSize(list);
      const horizontal = flexDirection === 'row-reverse';
      const scroll = (delta: number) => (horizontal ? wheel(list, 0, delta) : wheel(list, delta));
      expect(scroll(-10)).toBe(true);
      expect(scroll(10)).toBe(false);
      list[horizontal ? 'scrollLeft' : 'scrollTop'] = -200;
      expect(scroll(-10)).toBe(false);
      expect(scroll(10)).toBe(true);
    },
  );

  it('handles RTL combined with row-reverse', () => {
    render(
      <Region>
        <div
          style={{
            display: 'flex',
            flexDirection: 'row-reverse',
            direction: 'rtl',
            overflowX: 'auto',
          }}
        >
          Rows
        </div>
      </Region>,
    );
    const list = screen.getByText('Rows');
    setSize(list);
    expect(wheel(list, 0, 15)).toBe(true);
    expect(wheel(list, 0, -15)).toBe(false);
  });

  it('cancels the first move outside even when the lock missed touchstart', () => {
    const { rerender } = render(<Region enabled={false}>Panel</Region>);
    const touches = [{ identifier: 1, clientX: 0, clientY: 100 }];
    fireEvent.touchStart(document.body, { touches });
    rerender(<Region>Panel</Region>);
    expect(fireEvent.touchMove(document.body, { touches, cancelable: true })).toBe(false);
  });

  it('respects the scroll boundaries when swiping selected text', () => {
    render(
      <Region>
        <div data-testid="area" style={{ overflowY: 'auto' }}>
          <span>Selected</span>
        </div>
      </Region>,
    );
    const area = screen.getByTestId('area');
    const selected = screen.getByText('Selected');
    setSize(area);
    const selection = window.getSelection()!;
    selection.selectAllChildren(selected);
    const swipe = () => {
      fireEvent.touchStart(selected, { touches: [{ clientX: 20, clientY: 20 }] });
      return fireEvent.touchMove(selected, {
        touches: [{ clientX: 20, clientY: 4 }],
        cancelable: true,
      });
    };

    try {
      expect(swipe()).toBe(true);
      area.scrollTop = 200;
      expect(swipe()).toBe(false);
      expect(selection.toString()).toBe('Selected');
    } finally {
      selection.removeAllRanges();
    }
  });

  it.each(['ancestor', 'document'])('handles a late capture stop at the %s', (scope) => {
    render(
      <>
        <Region>Locked</Region>
        <div data-testid="parent">
          <div>Outside</div>
        </div>
      </>,
    );
    const row = screen.getByText('Outside');
    const target = scope === 'document' ? document : screen.getByTestId('parent');
    expect(wheel(row, 30)).toBe(false);
    const stop = (ev: Event) => ev.stopPropagation();
    target.addEventListener('wheel', stop, true);
    try {
      expect(wheel(row, 30)).toBe(false);
    } finally {
      target.removeEventListener('wheel', stop, true);
    }
  });

  it('gives a restored Suspense subtree priority when its layout effects resume', () => {
    const pending = new Promise<never>(() => {});
    const Inner = ({ suspend }: { suspend: boolean }) => {
      if (suspend) {
        throw pending;
      }
      return <div style={{ overflowY: 'auto' }}>First</div>;
    };
    const fixture = (suspend: boolean, second: boolean) => (
      <>
        <Suspense fallback={null}>
          <Region>
            <Inner suspend={suspend} />
          </Region>
        </Suspense>
        <Region enabled={second}>
          <div style={{ overflowY: 'auto' }}>Second</div>
        </Region>
      </>
    );
    const { rerender } = render(fixture(false, false));
    const first = screen.getByText('First');
    const second = screen.getByText('Second');
    setSize(first);
    setSize(second);
    rerender(fixture(true, true));
    expect(wheel(second, 25)).toBe(true);
    rerender(fixture(false, true));
    expect(wheel(first, 25)).toBe(true);
    expect(wheel(second, 25)).toBe(false);
  });

  it('coordinates separately loaded copies of the hook on one document', async () => {
    vi.resetModules();
    const { useScrollBlock: useOtherLock } = await import('../src');
    const Other = () => (
      <div {...useOtherLock()} style={{ overflowY: 'auto' }}>
        Other
      </div>
    );
    const fixture = (open: boolean) => (
      <>
        <Region>
          <div style={{ overflowY: 'auto' }}>First</div>
        </Region>
        {open && <Other />}
      </>
    );
    const { rerender } = render(fixture(false));
    const first = screen.getByText('First');
    setSize(first);
    rerender(fixture(true));
    const other = screen.getByText('Other');
    setSize(other);
    expect(wheel(first, 25)).toBe(false);
    expect(wheel(other, 25)).toBe(true);
    rerender(fixture(false));
    expect(wheel(first, 25)).toBe(true);
  });
});
