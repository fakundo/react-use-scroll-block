import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openLockedDemo } from './fixtures/demo';
import { scrollTop, swipe } from './input';

test.use({ hasTouch: true, viewport: { width: 390, height: 810 } });
test.beforeEach(openLockedDemo);

test('allows portal swipes and prevents swipes outside the region', async ({ page }) => {
  const outside = page.getByRole('list', { name: 'Outside' });
  const portal = page.getByRole('list', { name: 'Portal' });
  expect(await swipe(page, outside)).toBe(true);
  expect(await scrollTop(outside)).toBe(0);
  expect(await swipe(page, portal)).toBe(false);
  await expect.poll(() => scrollTop(portal)).toBeGreaterThan(0);
});

test('allows dragging a vertical range without scrolling the page', async ({ page }) => {
  await page.addStyleTag({ content: 'body { min-height: 200vh }' });
  const list = page.getByRole('list', { name: 'Inside' });
  await list.evaluate((el) => {
    el.style.overflow = 'hidden';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.value = '50';
    slider.style.cssText = 'writing-mode: vertical-lr; width: 32px; height: 220px';
    el.replaceChildren(slider);
  });
  const slider = list.getByRole('slider');
  const before = await page.evaluate(() => window.scrollY);

  expect(await swipe(page, slider)).toBe(false);
  await expect(slider).not.toHaveValue('50');
  expect(await page.evaluate(() => window.scrollY)).toBe(before);

  await slider.evaluate((el) => el.setAttribute('disabled', ''));
  expect(await swipe(page, slider)).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

const enableOnTouchStart = async (page: Page) => {
  await page.getByRole('button').click();
  await page.evaluate(() =>
    document.addEventListener('touchstart', () => document.querySelector('button')!.click(), {
      once: true,
    }),
  );
};

test('blocks the first move when the lock is activated during touchstart', async ({ page }) => {
  await enableOnTouchStart(page);
  const outside = page.getByRole('list', { name: 'Outside' });
  expect(await swipe(page, outside)).toBe(true);
  expect(await scrollTop(outside)).toBe(0);
});

test('recovers on the next swipe inside a panel enabled during touchstart', async ({ page }) => {
  await page.addStyleTag({ content: 'body { min-height: 220vh }' });
  const inside = page.getByRole('list', { name: 'Inside' });
  await enableOnTouchStart(page);

  expect(await swipe(page, inside)).toBe(true);
  // Only the first move is canceled. Later moves in the same swipe may scroll the list.
  const offset = await scrollTop(inside);
  expect(await swipe(page, inside)).toBe(false);
  await expect.poll(() => scrollTop(inside)).toBeGreaterThan(offset);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

const selectionCoversCenter = (target: Locator) =>
  target.evaluate((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const rects = window.getSelection()!.getRangeAt(0).getClientRects();
    return Array.from(rects).some(
      (rect) =>
        rect.left < x + width / 2 &&
        rect.right > x + width / 2 &&
        rect.top < y + height / 2 &&
        rect.bottom > y + height / 2,
    );
  });

test('swiping selected text scrolls only when the panel has room', async ({ page }) => {
  await page.addStyleTag({ content: 'body { min-height: 220vh }' });
  const inside = page.getByRole('list', { name: 'Inside' });
  await inside.evaluate((el) => {
    const text = document.createElement('span');
    text.textContent = 'Selected';
    text.style.cssText = 'white-space: nowrap; line-height: 1';
    el.replaceChildren(text);
    el.style.cssText = 'height: 200px; display: grid; place-items: center';
    window.getSelection()!.selectAllChildren(text);
  });
  const text = inside.getByText('Selected');
  await text.hover();
  const before = await page.evaluate(() => window.scrollY);
  expect(await selectionCoversCenter(text)).toBe(true);
  expect(await swipe(page, text)).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);

  await inside.evaluate((el) => {
    el.style.gridTemplateRows = '200px 400px';
  });
  expect(await selectionCoversCenter(text)).toBe(true);
  expect(await swipe(page, text)).toBe(false);
  await expect.poll(() => scrollTop(inside)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('ignores a selection covered by the panel or spanning empty parts of a block', async ({
  page,
}) => {
  const list = page.getByRole('list', { name: 'Inside' });
  await page.addStyleTag({ content: 'body {min-height:220vh}' });
  await list.evaluate((el) => {
    el.style.cssText =
      'position:fixed;inset:10px auto auto 10px;width:300px;height:280px;background:white;overflow:hidden;z-index:2';
    el.innerHTML = '<div style="height:100%">Short</div>';
    const behind = document.createElement('div');
    behind.style.cssText =
      'position:fixed;inset:0 auto auto 0;width:360px;font:30px/30px monospace';
    behind.textContent = 'Selected text '.repeat(60);
    document.body.appendChild(behind);
    window.getSelection()!.selectAllChildren(behind);
  });
  const check = async () => {
    expect(await selectionCoversCenter(list)).toBe(true);
    expect(await swipe(page, list)).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  };

  await check();
  await list.evaluate((el) => window.getSelection()!.selectAllChildren(el));
  await check();
});

test('a selection in the panel does not unlock a swipe on empty space', async ({ page }) => {
  const inside = page.getByRole('list', { name: 'Inside' });
  await page.addStyleTag({
    content:
      'body {min-height:220vh} ol {overflow:hidden;} ol li:not(:first-child) {display:none;}',
  });
  await inside.evaluate((el) => window.getSelection()!.selectAllChildren(el.querySelector('b')!));
  expect(await swipe(page, inside)).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
