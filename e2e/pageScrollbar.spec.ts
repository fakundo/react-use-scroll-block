import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openLockedDemo } from './fixtures/demo';
import { scrollTop } from './input';

// Headless Chromium hides classic scrollbars by default.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });
test.beforeEach(openLockedDemo);

const measure = (page: Page) =>
  page.evaluate(() => ({
    body: document.body.getBoundingClientRect().width,
    right: document.querySelector('h1')!.getBoundingClientRect().right,
    full: document.querySelector('main')!.getBoundingClientRect().width,
  }));

test('preserves the layout and fixed edges when the page scrollbar disappears', async ({
  page,
}) => {
  await page.addStyleTag({
    content: `
      body { min-height: 200vh; }
      main { position: fixed; inset: 0; max-width: none; }
      h1 { position: fixed; right: 0; bottom: 0; }
    `,
  });
  const root = page.locator('html');
  const toggle = page.getByRole('checkbox');
  const before = await measure(page);
  const hasScrollbar = await page.evaluate(() => innerWidth > document.documentElement.clientWidth);

  await toggle.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await expect(root).toHaveCSS('scrollbar-gutter', hasScrollbar ? 'stable' : 'auto');
  expect(await measure(page)).toEqual(before);
  await expect(page.locator('body')).not.toHaveAttribute('style');

  await toggle.uncheck();
  await expect(root).not.toHaveAttribute('style');
  expect(await measure(page)).toEqual(before);
});

test('removes the style attribute after a lock with no attribute reads', async ({ page }) => {
  const result = await page.getByRole('checkbox').evaluate(async (toggle: HTMLInputElement) => {
    const root = document.documentElement;
    toggle.click();
    await Promise.resolve();
    const overflow = root.style.overflow;
    toggle.click();
    await Promise.resolve();
    return [overflow, root.getAttribute('style')];
  });
  expect(result).toEqual(['hidden', null]);
});

test('adds no space on a page without a scrollbar', async ({ page }) => {
  const root = page.locator('html');
  const before = await measure(page);
  expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBe(0);

  await page.getByRole('checkbox').check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await expect(root).toHaveCSS('scrollbar-gutter', 'auto');
  expect(await measure(page)).toEqual(before);

  await page.getByRole('button').click();
  await expect(root).not.toHaveAttribute('style');
});

['overflow-x: hidden', 'overflow-y: auto'].forEach((overflow) => {
  test(`keeps the viewport scrolled when body has ${overflow}`, async ({ page }) => {
    await page.addStyleTag({
      content: `
        html, body { height: 100%; }
        body { ${overflow}; }
        main { min-height: 200vh; }
        #root > div:first-child { position: fixed; top: 0; z-index: 1; }
      `,
    });
    const toggle = page.getByRole('checkbox');
    const body = page.locator('body');
    const getOffset = () => page.evaluate(() => window.scrollY);
    await page.evaluate(() => window.scrollTo(0, 200));
    expect(await getOffset()).toBe(200);
    const before = await measure(page);

    await toggle.check();
    await expect(body).toHaveCSS('overflow', 'hidden');
    expect(await measure(page)).toEqual(before);
    expect(await getOffset()).toBe(200);

    await toggle.uncheck();
    await expect(body).not.toHaveAttribute('style');
    await expect(page.locator('html')).not.toHaveAttribute('style');
    expect(await measure(page)).toEqual(before);
    expect(await getOffset()).toBe(200);
  });
});

['html', 'body'].forEach((selector) => {
  test(`keeps the lock on html with layout containment on ${selector}`, async ({ page }) => {
    await page.addStyleTag({
      content: `body { overflow-y: auto; min-height: 200vh } ${selector} { contain: layout }`,
    });
    const root = page.locator('html');
    const body = page.locator('body');
    const toggle = page.getByRole('checkbox');

    await toggle.check();
    await expect(root).toHaveCSS('overflow', 'hidden');
    await expect(body).toHaveCSS('overflow-y', 'auto');
    await expect(body).not.toHaveAttribute('style');

    await toggle.uncheck();
    await expect(root).not.toHaveAttribute('style');
  });
});

test('keeps the lock on html when its overflow is explicit', async ({ page }) => {
  await page.addStyleTag({ content: 'html { overflow: auto } body { overflow-x: hidden }' });
  await page.getByRole('checkbox').check();

  await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
  await expect(page.locator('body')).not.toHaveAttribute('style');
});

const addThemeVariables = ({ style }: HTMLElement | SVGElement, count = 100) => {
  for (let i = 0; i < count; i += 1) {
    style.setProperty(`--token-${i}`, String(i));
  }
};

[0, 10].forEach((count) => {
  test(`restores a single overflow axis with ${count} theme variables`, async ({ page }) => {
    const root = page.locator('html');
    const toggle = page.getByRole('checkbox');
    await root.evaluate(addThemeVariables, count);
    await root.evaluate(({ style }) => {
      style.setProperty('overflow-y', 'auto', 'important');
    });

    await toggle.check();
    await expect(root).toHaveCSS('overflow', 'hidden');
    await root.evaluate(({ style }) => {
      style.overflowY = 'scroll';
    });
    await toggle.uncheck();

    expect(
      await root.evaluate(({ style }) => [
        style.overflowX,
        style.overflowY,
        style.getPropertyPriority('overflow-y'),
      ]),
    ).toEqual(['', 'auto', 'important']);
  });
});

test('preserves independent axes on a root with inline theme variables', async ({ page }) => {
  const root = page.locator('html');
  const toggle = page.getByRole('checkbox');
  await root.evaluate(addThemeVariables);

  await toggle.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await root.evaluate(({ style }) => {
    style.overflowY = 'scroll';
  });
  await toggle.uncheck();
  await expect(root).toHaveCSS('overflow', 'visible');
  await root.evaluate(({ style }) => {
    style.setProperty('overflow-x', 'auto', 'important');
    style.overflowY = 'scroll';
  });
  await toggle.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await toggle.uncheck();
  expect(
    await root.evaluate(({ style }) => [
      style.overflowX,
      style.getPropertyPriority('overflow-x'),
      style.overflowY,
      style.getPropertyPriority('overflow-y'),
      style.getPropertyValue('--token-99'),
    ]),
  ).toEqual(['auto', 'important', 'scroll', '', '99']);
});

test('preserves a lone variable axis among inline theme variables', async ({ page }) => {
  const root = page.locator('html');
  const toggle = page.getByRole('checkbox');
  await root.evaluate(addThemeVariables);
  await root.evaluate(({ style }) => {
    style.setProperty('--mode', 'scroll');
    style.setProperty('overflow', 'var(--mode)');
    style.removeProperty('overflow-x');
  });

  await expect(root).toHaveCSS('overflow-y', 'scroll');
  await toggle.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await toggle.uncheck();
  await expect(root).toHaveCSS('overflow-y', 'scroll');
  const hasLogicalAxes = await root.evaluate(({ style }) => {
    style.setProperty('--mode', 'auto');
    return 'overflowBlock' in style;
  });
  await toggle.check();
  await toggle.uncheck();
  await expect(root).toHaveCSS('overflow-y', hasLogicalAxes ? 'auto' : 'scroll');
});

test('restores both axes and leaves an unmanaged gutter alone', async ({ page }) => {
  const root = page.locator('html');
  const toggle = page.getByRole('checkbox');
  await root.evaluate(({ style }) => {
    style.setProperty('overflow', 'auto', 'important');
    style.scrollbarGutter = 'stable';
  });
  await toggle.check();

  await root.evaluate(({ style }) => {
    style.overflowY = 'scroll';
    style.scrollbarGutter = 'stable both-edges';
  });
  await toggle.uncheck();

  expect(
    await root.evaluate(({ style }) => [
      style.overflowX,
      style.getPropertyPriority('overflow-x'),
      style.overflowY,
      style.getPropertyPriority('overflow-y'),
      style.scrollbarGutter,
    ]),
  ).toEqual(['auto', 'important', 'auto', 'important', 'stable both-edges']);
});

[
  'overflow-y: hidden; overflow-block: auto',
  '--mode: hidden; overflow: var(--mode); overflow-x: auto',
].forEach((inlineStyle) => {
  test(`restores the cascade for ${inlineStyle}`, async ({ page }) => {
    const root = page.locator('html');
    const toggle = page.getByRole('checkbox');
    await root.evaluate((el, value) => el.setAttribute('style', value), inlineStyle);
    await root.evaluate(addThemeVariables);
    const before = await root.evaluate((el) => getComputedStyle(el).overflowY);

    await toggle.check();
    await expect(root).toHaveCSS('overflow', 'hidden');
    await toggle.uncheck();

    await expect(root).toHaveCSS('overflow-y', before);

    await toggle.check();
    await root.evaluate(({ style }) => {
      style.color = 'blue';
    });
    await toggle.uncheck();

    await expect(root).toHaveCSS('overflow-y', before);
    await expect(root).toHaveCSS('color', 'rgb(0, 0, 255)');

    // The next lock must preserve the same cascade after the app's edit.
    await toggle.check();
    await toggle.uncheck();
    await expect(root).toHaveCSS('overflow-y', before);
    await expect(root).toHaveCSS('color', 'rgb(0, 0, 255)');

    if (inlineStyle.includes('var(')) {
      const hasLogicalAxes = await root.evaluate(({ style }) => {
        style.setProperty('--mode', 'scroll');
        return 'overflowBlock' in style;
      });
      await expect(root).toHaveCSS('overflow-x', 'auto');
      if (hasLogicalAxes) {
        await expect(root).toHaveCSS('overflow-y', 'scroll');
      }
    }
  });
});

test('restores the original order of physical and logical overflow', async ({ page }) => {
  const root = page.locator('html');
  const toggle = page.getByRole('checkbox');

  await root.evaluate(({ style }) => {
    style.setProperty('overflow-block', 'auto');
    style.overflowY = 'scroll';
  });
  await expect(root).toHaveCSS('overflow-y', 'scroll');

  await toggle.check();
  await root.evaluate(({ style }) => {
    style.removeProperty('overflow-block');
    style.setProperty('overflow-block', 'auto');
  });
  await toggle.uncheck();

  await expect(root).toHaveCSS('overflow-y', 'scroll');
});

test('preserves changes to the order of unrelated declarations', async ({ page }) => {
  const root = page.locator('html');
  const toggle = page.getByRole('checkbox');
  await root.evaluate(({ style }) => {
    style.cssText = 'padding-left: 4px; padding-inline-start: 12px; overflow: auto';
  });
  await expect(root).toHaveCSS('padding-left', '12px');

  await toggle.check();
  await root.evaluate(({ style }) => {
    style.removeProperty('padding-left');
    style.paddingLeft = '4px';
  });
  await expect(root).toHaveCSS('padding-left', '4px');

  await toggle.uncheck();
  await expect(root).toHaveCSS('padding-left', '4px');
  await expect(root).toHaveCSS('overflow', 'auto');
  await expect(root).toHaveCSS('scrollbar-gutter', 'auto');
});

test('restores independent overflow axes and an existing two-sided gutter', async ({ page }) => {
  const root = page.locator('html');
  await root.evaluate((el) => {
    el.style.cssText =
      'overflow-x: clip !important; overflow-y: scroll; scrollbar-gutter: stable both-edges';
  });
  const before = await measure(page);
  const toggle = page.getByRole('checkbox');
  await toggle.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await expect(root).toHaveCSS('scrollbar-gutter', 'stable both-edges');
  expect(await measure(page)).toEqual(before);

  await toggle.uncheck();
  expect(
    await root.evaluate(({ style }) => [
      style.overflowX,
      style.getPropertyPriority('overflow-x'),
      style.overflowY,
      style.getPropertyPriority('overflow-y'),
      style.scrollbarGutter,
    ]),
  ).toEqual(['clip', 'important', 'scroll', '', 'stable both-edges']);
});

test('blocks page keys only while hidden and keeps the portal keyboard-scrollable', async ({
  page,
}) => {
  await page.addStyleTag({ content: 'body { min-height: 250vh }' });
  const toggle = page.getByRole('checkbox');
  const heading = page.getByRole('heading', { level: 1 });
  const portal = page.getByRole('list', { name: 'Portal' });
  const pageOffset = () => page.evaluate(() => scrollY);

  await toggle.check();
  await heading.click();
  await page.keyboard.press('PageDown');
  await portal.focus();
  await page.keyboard.press('PageDown');
  await expect.poll(() => scrollTop(portal)).toBeGreaterThan(0);
  expect(await pageOffset()).toBe(0);

  await toggle.uncheck();
  await heading.click();
  await page.keyboard.press('PageDown');
  await expect.poll(pageOffset).toBeGreaterThan(0);
});
