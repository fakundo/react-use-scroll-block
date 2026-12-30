import { StrictMode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useScrollBlock } from '../src';
import type { UseScrollBlockOptions } from '../src';

const root = document.documentElement;
const { style } = root;

const Panel = (options: UseScrollBlockOptions) => <div {...useScrollBlock(options)} />;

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
    const { rerender, unmount } = render(<Panel />);

    rerender(<Panel enabled={false} hideScrollBar />);
    expect(measure).not.toHaveBeenCalled();
    expect(root.hasAttribute('style')).toBe(false);

    rerender(<Panel enabled hideScrollBar />);
    expect(style.overflow).toBe('hidden');
    expect(style.scrollbarGutter).toBe('stable');
    expect(document.body.hasAttribute('style')).toBe(false);

    rerender(<Panel hideScrollBar={false} />);
    expect(root.hasAttribute('style')).toBe(false);

    rerender(<Panel hideScrollBar />);
    rerender(<Panel enabled={false} hideScrollBar />);
    expect(root.hasAttribute('style')).toBe(false);
    expect(measure).toHaveBeenCalledTimes(2);
    unmount();
  });

  it('does not add a gutter when the scrollbar takes up no space', () => {
    mockScrollbar(0);
    const { unmount } = render(<Panel hideScrollBar />, { wrapper: StrictMode });

    expect(style.overflow).toBe('hidden');
    expect(style.scrollbarGutter).toBe('');
    unmount();
    expect(root.hasAttribute('style')).toBe(false);
  });

  it('preserves a gutter on both edges from a stylesheet', () => {
    const measure = mockScrollbar(15);
    render(<style>{'html { scrollbar-gutter: stable both-edges; }'}</style>);
    const { unmount } = render(<Panel hideScrollBar />);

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
    const { unmount } = render(<Panel hideScrollBar />);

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
    const { unmount } = render(<Panel hideScrollBar />);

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
    const { unmount } = render(<Panel hideScrollBar />);

    style.setProperty('overflow', 'hidden');
    style.scrollbarGutter = 'stable both-edges';
    unmount();

    expect(style.overflow).toBe('');
    expect(style.scrollbarGutter).toBe('auto');
    expect(style.getPropertyPriority('scrollbar-gutter')).toBe('important');
  });

  it('restores only the managed properties after the app removes the style attribute', () => {
    root.setAttribute('style', 'overflow: auto; color: red');
    const { unmount } = render(<Panel hideScrollBar />);

    root.removeAttribute('style');
    unmount();

    expect(style.overflow).toBe('auto');
    expect(style.color).toBe('');
  });

  it('retains additions and removals during the lock', () => {
    style.setProperty('color', 'red');
    style.setProperty('overflow', 'scroll');
    const { unmount } = render(<Panel hideScrollBar />);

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
    const { unmount } = render(<Panel hideScrollBar />);

    unmount();
    expect(root.getAttribute('style')).toBe('');
  });

  it('restores managed properties removed by the app', () => {
    mockScrollbar(15);
    style.overflow = 'scroll';
    style.scrollbarGutter = 'auto';
    const { unmount } = render(<Panel hideScrollBar />);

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
      const parent = render(<Panel hideScrollBar />);
      const child = render(<Panel hideScrollBar />);
      const other = render(<Panel />);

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
