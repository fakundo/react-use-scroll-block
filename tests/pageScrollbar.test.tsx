import { StrictMode } from 'react';
import { cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useScrollBlock } from '../src';
import type { UseScrollBlockOptions } from '../src';

const root = document.documentElement;
const { style } = root;
const mockScrollbar = (width: number) =>
  vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(window.innerWidth - width);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  root.removeAttribute('style');
});

describe('hideScrollBar', () => {
  it('only measures and hides the scrollbar for an active request', () => {
    const measure = mockScrollbar(15);
    const { result, rerender, unmount } = renderHook(
      (options: UseScrollBlockOptions) => useScrollBlock(options),
      { initialProps: {} },
    );
    const props = result.current;

    rerender({ enabled: false, hideScrollBar: true });
    expect(measure).not.toHaveBeenCalled();
    expect(root.hasAttribute('style')).toBe(false);

    rerender({ enabled: true, hideScrollBar: true });
    expect(style.overflow).toBe('hidden');
    expect(style.scrollbarGutter).toBe('stable');
    expect(document.body.hasAttribute('style')).toBe(false);
    expect(result.current).toBe(props);

    rerender({ hideScrollBar: false });
    expect(root.hasAttribute('style')).toBe(false);
    expect(result.current).toBe(props);

    rerender({ hideScrollBar: true });
    rerender({ enabled: false, hideScrollBar: true });
    expect(root.hasAttribute('style')).toBe(false);
    expect(measure).toHaveBeenCalledTimes(2);
    unmount();
  });

  it('does not add a gutter when the scrollbar takes up no space', () => {
    mockScrollbar(0);
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }), {
      wrapper: StrictMode,
    });

    expect(style.overflow).toBe('hidden');
    expect(style.scrollbarGutter).toBe('');
    unmount();
    expect(root.hasAttribute('style')).toBe(false);
  });

  it('preserves a gutter on both edges from a stylesheet', () => {
    const measure = mockScrollbar(15);
    render(<style>{'html { scrollbar-gutter: stable both-edges; }'}</style>);
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }));

    expect(measure).not.toHaveBeenCalled();
    expect(style.scrollbarGutter).toBe('');
    expect(getComputedStyle(root).scrollbarGutter).toBe('stable both-edges');
    unmount();
    expect(root.hasAttribute('style')).toBe(false);
  });

  it('restores both properties without assigning a style attribute or cssText', () => {
    mockScrollbar(15);
    style.overflow = 'auto';
    style.color = 'red';
    const setAttribute = vi.spyOn(root, 'setAttribute');
    const setCssText = vi.spyOn(style, 'cssText', 'set');
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }));

    expect(style.overflow).toBe('hidden');
    expect(style.scrollbarGutter).toBe('stable');

    unmount();
    expect(style.overflow).toBe('auto');
    expect(style.scrollbarGutter).toBe('');
    expect(style.color).toBe('red');
    expect(setAttribute).not.toHaveBeenCalledWith('style', expect.anything());
    expect(setCssText).not.toHaveBeenCalled();
  });

  it('restores inline priorities without reverting unrelated changes', () => {
    mockScrollbar(15);
    style.setProperty('overflow', 'scroll', 'important');
    style.setProperty('scrollbar-gutter', 'auto', 'important');
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }));

    expect(style.overflow).toBe('hidden');
    expect(style.scrollbarGutter).toBe('stable');
    style.color = 'red';
    unmount();
    expect(style.overflow).toBe('scroll');
    expect(style.getPropertyPriority('overflow')).toBe('important');
    expect(style.scrollbarGutter).toBe('auto');
    expect(style.getPropertyPriority('scrollbar-gutter')).toBe('important');
    expect(style.color).toBe('red');
  });

  it('discards edits to the properties it manages', () => {
    mockScrollbar(15);
    style.setProperty('scrollbar-gutter', 'auto', 'important');
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }));

    style.setProperty('overflow', 'hidden');
    style.scrollbarGutter = 'stable both-edges';
    unmount();

    expect(style.overflow).toBe('');
    expect(style.scrollbarGutter).toBe('auto');
    expect(style.getPropertyPriority('scrollbar-gutter')).toBe('important');
  });

  it('restores only the managed properties after the app removes the style attribute', () => {
    root.setAttribute('style', 'overflow: auto; color: red');
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }));

    root.removeAttribute('style');
    unmount();

    expect(style.overflow).toBe('auto');
    expect(style.color).toBe('');
  });

  it('retains additions and removals during the lock', () => {
    style.setProperty('color', 'red');
    style.setProperty('overflow', 'scroll');
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }));

    style.removeProperty('color');
    style.setProperty('--spacing', '4px', 'important');
    unmount();

    expect(style.color).toBe('');
    expect(style.getPropertyValue('--spacing')).toBe('4px');
    expect(style.getPropertyPriority('--spacing')).toBe('important');
    expect(style.overflow).toBe('scroll');
  });

  it('leaves an existing empty style attribute in place', () => {
    root.setAttribute('style', '');
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }));

    unmount();
    expect(root.getAttribute('style')).toBe('');
  });

  it('restores managed properties removed by the app', () => {
    mockScrollbar(15);
    style.overflow = 'scroll';
    style.scrollbarGutter = 'auto';
    const { unmount } = renderHook(() => useScrollBlock({ hideScrollBar: true }));

    style.removeProperty('overflow');
    style.removeProperty('scrollbar-gutter');
    unmount();

    expect(style.overflow).toBe('scroll');
    expect(style.scrollbarGutter).toBe('auto');
  });

  it.each([true, false])(
    'only restores after the last request (parent first: %s)',
    (parentFirst) => {
      const measure = mockScrollbar(15);
      const parent = renderHook(() => useScrollBlock({ hideScrollBar: true }));
      const child = renderHook(() => useScrollBlock({ hideScrollBar: true }));
      const other = renderHook(() => useScrollBlock());

      expect(measure).toHaveBeenCalledTimes(1);
      (parentFirst ? parent : child).unmount();
      expect(style.overflow).toBe('hidden');
      expect(style.scrollbarGutter).toBe('stable');
      (parentFirst ? child : parent).unmount();
      expect(root.hasAttribute('style')).toBe(false);
      other.unmount();
    },
  );
});
