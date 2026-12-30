// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { useScrollBlock } from '../src';

it.each([false, true])(
  'renders on the server without DOM access or warnings (hideScrollBar: %s)',
  (hideScrollBar) => {
    const consoleError = vi.spyOn(console, 'error');
    const Region = () => <section {...useScrollBlock({ hideScrollBar })}>Article</section>;
    try {
      expect(renderToString(<Region />)).toBe('<section>Article</section>');
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  },
);
