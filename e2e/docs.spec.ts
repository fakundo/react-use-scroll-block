import { expect, test } from '@playwright/test';
import { scrollTop, swipe, wheel } from './input';

test.beforeEach(async ({ page }) => {
  await page.goto('/demo/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('useScrollBlock');
});

test('exposes source and API tables on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByRole('link', { name: 'Examples', exact: true }).click();
  await expect(page.locator('.example')).toHaveCount(4);

  const first = page.locator('#portals');
  await first.locator('summary').click();

  const blocks = first.locator('.source pre');
  await expect(blocks.first()).toContainText("from 'react-use-scroll-block'");
  await expect(blocks.last()).toContainText('.lists');
  await expect(blocks.first().locator('.line').first()).toBeVisible();

  await page.getByRole('link', { name: 'API', exact: true }).click();
  await expect(page.locator('#api h2')).toBeInViewport();
  await expect(page.locator('#api table')).toHaveCount(2);
  await expect(page.locator('#api tr').filter({ hasText: 'hideScrollBar' })).toContainText('false');
  const options = page.locator('#api table').first();
  await expect(options.getByText('onWheelCapture', { exact: true })).toBeVisible();
  await expect(options.getByText('onTouchMoveCapture', { exact: true })).toBeVisible();
  const result = page.locator('#api table').last();
  await expect(result.getByText('ref', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('reports capture callbacks with the lock on and off', async ({ page, browserName }) => {
  const panel = page.locator('#portals');
  const toggle = panel.getByRole('button', { name: 'Scroll lock' });
  const inside = panel.getByRole('list', { name: 'Inside' });
  const portal = panel.getByRole('list', { name: 'Portal' });
  const callback = panel.locator('output');

  await toggle.click();
  expect(await wheel(page, portal, 60)).toBe(false);
  await expect(callback).toContainText('onWheelCapture · lock on');
  if (browserName === 'chromium') {
    expect(await swipe(page, inside)).toBe(false);
    await expect(callback).toContainText('onTouchMoveCapture · lock on');
  }

  await toggle.click();
  expect(await wheel(page, inside, 60)).toBe(false);
  await expect(callback).toContainText('onWheelCapture · lock off');
  if (browserName === 'chromium') {
    expect(await swipe(page, portal)).toBe(false);
    await expect(callback).toContainText('onTouchMoveCapture · lock off');
  }
});

test('locks the page, keeps the portal scrollable and releases with Escape', async ({ page }) => {
  const panel = page.locator('#portals');
  const toggle = panel.getByRole('button', { name: 'Scroll lock' });
  const outside = panel.getByRole('list', { name: 'Outside' });
  const portal = panel.getByRole('list', { name: 'Portal' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const hideScrollBar = page.getByRole('checkbox', { name: 'Hide page scrollbar' });
  await hideScrollBar.check();
  await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
  await expect(panel.locator('.toolbar code')).toContainText('hideScrollBar: true');

  expect(await wheel(page, outside, 60)).toBe(true);
  expect(await wheel(page, portal, 60)).toBe(false);
  await expect.poll(() => scrollTop(portal)).toBeGreaterThan(0);

  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('html')).not.toHaveAttribute('style');
  expect(await wheel(page, outside, 60)).toBe(false);
});

test('scrolls the handbook and the RTL palette and releases from the floating control', async ({
  page,
}) => {
  const nested = page.locator('#nested');
  await nested.getByRole('button').click();
  const chapters = nested.getByRole('list', { name: 'Chapters' });
  expect(await wheel(page, chapters, 60)).toBe(false);
  await expect.poll(() => scrollTop(chapters)).toBeGreaterThan(0);
  await page.getByRole('button', { name: /Unlock/ }).click();

  const horizontal = page.locator('#horizontal');
  await horizontal.getByRole('button').click();
  await horizontal.getByRole('checkbox').check();
  const palette = horizontal.getByRole('list', { name: 'Palette' });
  await expect(palette).toHaveAttribute('dir', 'rtl');
  expect(await wheel(page, palette, 0, -60)).toBe(false);
  await expect.poll(() => palette.evaluate((list) => list.scrollLeft)).toBeLessThan(0);
  await page.getByRole('button', { name: /Unlock/ }).click();
  await expect(horizontal.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
});

test('scrolls the dialog itself on a short screen without moving the page', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 240 });
  await page.getByRole('button', { name: 'Open Library' }).click();
  const dialog = page.getByRole('dialog', { name: 'Library' });
  const title = dialog.getByText('Library', { exact: true });
  await expect(title).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  const before = await page.evaluate(() => window.scrollY);

  expect(await wheel(page, title, 60)).toBe(false);
  await expect.poll(() => scrollTop(dialog)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('restores the parent after the inner dialog closes', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Library' }).click();
  const root = page.locator('html');
  await page.getByRole('dialog', { name: 'Library' }).getByRole('checkbox').check();
  await expect(root).toHaveCSS('overflow', 'hidden');
  const library = page.getByRole('list', { name: 'Library' });
  expect(await wheel(page, library, 60)).toBe(false);
  await expect.poll(() => scrollTop(library)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Open Collection' }).click();
  const collection = page.getByRole('list', { name: 'Collection' });
  expect(await wheel(page, collection, 60)).toBe(false);
  await expect.poll(() => scrollTop(collection)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(collection).toBeHidden();
  await expect(root).toHaveCSS('overflow', 'hidden');
  await expect(page.getByRole('button', { name: 'Open Collection' })).toBeFocused();
  expect(await wheel(page, library, -60)).toBe(false);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(root).not.toHaveAttribute('style');
  await expect(page.getByRole('button', { name: 'Open Library' })).toBeFocused();
});
