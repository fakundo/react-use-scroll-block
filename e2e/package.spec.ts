import { expect, test } from '@playwright/test';
import { build } from 'vite';
import { scrollTop, wheel } from './input';

// Exercise the gutter as well as overflow in headless Chromium.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

let panels: string;

test.beforeAll(async () => {
  const bundle = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      rolldownOptions: {
        input: 'e2e/fixtures/panels.jsx',
        output: { format: 'iife' },
      },
    },
  });
  const result = Array.isArray(bundle) ? bundle[0] : bundle;
  if (!result || !('output' in result)) {
    throw new Error('Expected the panels bundle');
  }

  panels = result.output[0].code;
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const { dataset } = document.documentElement;
      dataset.violations = [dataset.violations, event.effectiveDirective].join(' ').trim();
    });
  });

  await page.route('/panels.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: panels }),
  );
  await page.route('/panels', (route) =>
    route.fulfill({
      contentType: 'text/html',
      headers: {
        'Content-Security-Policy':
          "default-src 'none'; script-src 'self'; img-src 'self'; " +
          "style-src 'none'; style-src-attr 'none'; style-src-elem 'none'",
      },
      body: '<!doctype html><div id="root"></div><script src="/panels.js"></script>',
    }),
  );

  const response = await page.goto('/panels');
  expect(response?.headers()['content-security-policy']).toContain("style-src-attr 'none'");
});

test.afterEach(async ({ page }) => {
  // Wait for earlier reports before running the attribute probe in isolation.
  const root = page.locator('html');
  await page.evaluate(() => {
    const sheet = document.createElement('style');
    sheet.textContent = 'span { visibility: hidden }';
    document.head.appendChild(sheet);
  });
  await expect(root).toHaveAttribute('data-violations', 'style-src-elem');

  await page.evaluate(() => {
    delete document.documentElement.dataset.violations;
    const probe = document.body.appendChild(document.createElement('span'));
    probe.setAttribute('style', 'visibility: hidden');
  });
  await expect(root).toHaveAttribute('data-violations', 'style-src-attr');
});

test('restores a resolved axis when a partial shorthand conflicts with logical overflow', async ({
  page,
}) => {
  const root = page.locator('html');
  const toggle = page.getByRole('checkbox');
  await root.evaluate(({ style }) => {
    style.setProperty('--mode', 'auto');
    style.setProperty('overflow-block', 'hidden');
    style.setProperty('overflow', 'var(--mode)');
    style.setProperty('overflow-x', 'auto');
  });

  await expect(root).toHaveCSS('overflow-y', 'auto');
  await toggle.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await toggle.uncheck();
  await expect(root).toHaveCSS('overflow-y', 'auto');

  await root.evaluate(({ style }) => style.setProperty('--mode', 'scroll'));
  await expect(root).toHaveCSS('overflow-x', 'auto');
  await expect(root).toHaveCSS('overflow-y', 'auto');

  await toggle.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await root.evaluate((el) => el.removeAttribute('style'));
  await toggle.uncheck();
  await expect(root).toHaveCSS('overflow', 'auto');
  expect(await root.evaluate(({ style }) => style.getPropertyValue('--mode'))).toBe('');
});

test('preserves the priority of a resolved overflow axis', async ({ page }) => {
  const root = page.locator('html');
  const toggle = page.getByRole('checkbox');
  await root.evaluate(({ style }) => {
    style.setProperty('--mode', 'scroll');
    style.setProperty('overflow-block', 'hidden', 'important');
    style.setProperty('overflow', 'var(--mode)', 'important');
    style.setProperty('overflow-x', 'auto', 'important');
  });

  await expect(root).toHaveCSS('overflow-y', 'scroll');
  await toggle.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await toggle.uncheck();
  await expect(root).toHaveCSS('overflow-x', 'auto');
  await expect(root).toHaveCSS('overflow-y', 'scroll');
  expect(await root.evaluate(({ style }) => style.getPropertyPriority('overflow-y'))).toBe(
    'important',
  );
});

['overflow-block', 'overflow-inline'].forEach((axis) => {
  test(`restores a variable shorthand after ${axis} despite app edits`, async ({ page }) => {
    const root = page.locator('html');
    const toggle = page.getByRole('checkbox');
    await root.evaluate(({ style }, key) => {
      style.setProperty('--mode', 'auto');
      style.setProperty(key, 'hidden');
      style.setProperty('overflow', 'var(--mode)');
    }, axis);

    await expect(root).toHaveCSS('overflow', 'auto');
    await toggle.check();
    await expect(root).toHaveCSS('overflow', 'hidden');
    await root.evaluate(({ style }) => {
      style.overflowX = 'scroll';
      style.removeProperty('overflow-y');
    });
    await toggle.uncheck();
    await expect(root).toHaveCSS('overflow', 'auto');

    await root.evaluate(({ style }) => style.setProperty('--mode', 'scroll'));
    await expect(root).toHaveCSS('overflow', 'scroll');
  });
});

test('shares the lock stack between built ESM and CommonJS panels in a portal', async ({
  page,
}) => {
  const parent = page.locator('#parent');
  const child = page.locator('#child');
  const toggle = page.getByRole('button');
  const hideScrollBar = page.getByRole('checkbox');
  const root = page.locator('html');
  expect(await wheel(page, parent, 60)).toBe(false);
  await expect.poll(() => scrollTop(parent)).toBeGreaterThan(0);

  await hideScrollBar.check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await toggle.click();
  await hideScrollBar.uncheck();
  await expect(root).toHaveCSS('overflow', 'hidden');
  const before = await scrollTop(parent);
  expect(await wheel(page, parent, 60)).toBe(true);
  expect(await wheel(page, child, 60)).toBe(false);
  await expect.poll(() => scrollTop(child)).toBeGreaterThan(0);
  expect(await scrollTop(parent)).toBe(before);

  await toggle.click();
  await expect(root).not.toHaveAttribute('style');
  expect(await wheel(page, parent, 60)).toBe(false);
  await expect.poll(() => scrollTop(parent)).toBeGreaterThan(before);
});

['html', 'body'].forEach((selector) => {
  test(`restores ${selector} styles under strict CSP after the last lock`, async ({ page }) => {
    const target = page.locator(selector);
    const child = page.getByRole('button');
    const parent = page.getByRole('checkbox');

    await target.evaluate((element) => {
      document.body.style.minHeight = '200vh';
      document.documentElement.style.setProperty('scrollbar-gutter', 'auto', 'important');
      element.style.setProperty('overflow', 'auto', 'important');
      element.style.setProperty('--original', '12px');
    });

    await parent.check();
    await expect(target).toHaveCSS('overflow', 'hidden');
    await child.click();
    await parent.uncheck();
    await expect(target).toHaveCSS('overflow', 'hidden');

    await target.evaluate(({ style }) => {
      style.overflowY = 'scroll';
      style.setProperty('--edited', '8px', 'important');
    });
    await child.click();

    await expect(target).toHaveCSS('overflow', 'auto');
    expect(
      await target.evaluate(({ style }) => [
        style.getPropertyPriority('overflow-x'),
        style.getPropertyPriority('overflow-y'),
        style.getPropertyValue('--original'),
        style.getPropertyValue('--edited'),
        style.getPropertyPriority('--edited'),
        document.documentElement.style.scrollbarGutter,
        document.documentElement.style.getPropertyPriority('scrollbar-gutter'),
      ]),
    ).toEqual(['important', 'important', '12px', '8px', 'important', 'auto', 'important']);

    await parent.check();
    await parent.uncheck();
    await expect(target).toHaveCSS('overflow', 'auto');
  });
});
