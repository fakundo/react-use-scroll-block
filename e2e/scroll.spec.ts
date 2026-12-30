import { expect, test } from '@playwright/test';
import { openLockedDemo } from './fixtures/demo';
import { scrollTop, shiftWheel, wheel } from './input';

test.beforeEach(openLockedDemo);

test('blocks the background even when capture stops propagation and releases on disable', async ({
  page,
}) => {
  const list = page.getByRole('list', { name: 'Outside' });
  expect(await wheel(page, list, 90)).toBe(true);
  expect(await scrollTop(list)).toBe(0);
  await page.getByRole('button').click();
  expect(await wheel(page, list, 90)).toBe(false);
  await expect.poll(() => scrollTop(list)).toBeGreaterThan(0);
});

['Inside', 'Portal'].forEach((name) => {
  test(`scrolls the ${name} list without chaining at the edges`, async ({ page }) => {
    await page.addStyleTag({ content: 'body { min-height: 180vh; }' });
    const list = page.getByRole('list', { name });
    expect(await list.evaluate((el) => !!el.closest('#root'))).toBe(name === 'Inside');
    const before = await page.evaluate(() => window.scrollY);
    expect(await wheel(page, list, -90)).toBe(true);
    expect(await wheel(page, list, 90)).toBe(false);
    await expect.poll(() => scrollTop(list)).toBeGreaterThan(0);
    await list.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    expect(await wheel(page, list, 90)).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    expect(await page.locator('body').getAttribute('style')).toBeNull();
  });
});

test('scrolls a textarea inside the lock and stops at both edges', async ({ page }) => {
  await page.addStyleTag({ content: 'body { min-height: 200vh }' });
  const list = page.getByRole('list', { name: 'Inside' });
  await list.evaluate((el) => {
    const field = document.createElement('textarea');
    field.value = 'Line\n'.repeat(100);
    field.style.cssText = 'width: 100%; height: 120px; overflow: auto';
    el.replaceChildren(field);
  });
  const field = list.getByRole('textbox');
  const before = await page.evaluate(() => window.scrollY);

  expect(await wheel(page, field, -60)).toBe(true);
  expect(await wheel(page, field, 60)).toBe(false);
  await expect.poll(() => scrollTop(field)).toBeGreaterThan(0);
  await field.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await wheel(page, field, 60)).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('keeps reversed lists inside their boundary', async ({ page }) => {
  await page.addStyleTag({
    content:
      'body { min-height: 210vh; } ol {display:flex;flex-direction:column-reverse} li {flex:none}',
  });
  const list = page.getByRole('list', { name: 'Inside' });
  expect(await wheel(page, list, 90)).toBe(true);
  expect(await wheel(page, list, -90)).toBe(false);
  await expect.poll(() => scrollTop(list)).toBeLessThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('keeps diagonal wheel input inside a vertical list', async ({ page }) => {
  await page.addStyleTag({
    content: 'body { min-width: 200vw; min-height: 200vh } main { width: 960px; margin: 0 }',
  });
  const list = page.getByRole('list', { name: 'Inside' });
  const pageOffset = () => page.evaluate(() => [window.scrollX, window.scrollY]);
  await list.hover();
  const before = await pageOffset();

  expect(await wheel(page, list, 80, 40)).toBe(false);
  await expect.poll(() => scrollTop(list)).toBeGreaterThan(0);
  expect(await pageOffset()).toEqual(before);
  expect(await wheel(page, list, 40, 80)).toBe(true);
  expect(await pageOffset()).toEqual(before);

  await list.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await wheel(page, list, 80, 40)).toBe(true);
  expect(await pageOffset()).toEqual(before);
});

test('respects native Shift + wheel direction and never scrolls the background', async ({
  page,
}) => {
  const list = page.getByRole('list', { name: 'Inside' });
  await page.addStyleTag({
    content: 'body {min-height:200vh} ol {overflow:auto} li {min-width:1200px}',
  });
  const offsets = () => list.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  await page.getByRole('button').click();
  await shiftWheel(page, list, 86);
  await expect.poll(offsets).not.toEqual([0, 0]);
  const [x] = await offsets();
  const horizontal = !!x;
  await list.evaluate((el) => el.scrollTo(0, 0));
  await page.getByRole('button').click();

  expect(await shiftWheel(page, list, 86)).toBe(false);
  await expect.poll(async () => (await offsets())[horizontal ? 0 : 1]).toBeGreaterThan(0);
  await list.evaluate((el, isHorizontal) => {
    el.scrollTo(isHorizontal ? el.scrollWidth : 0, isHorizontal ? 0 : el.scrollHeight);
  }, horizontal);
  expect(await shiftWheel(page, list, 86)).toBe(true);
  expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
});

test('preserves native horizontal wheel input with Shift inside the lock', async ({ page }) => {
  const list = page.getByRole('list', { name: 'Inside' });
  const toggle = page.getByRole('button');
  await page.addStyleTag({
    content: 'ol { overflow-x: auto; overflow-y: hidden } li { min-width: 1200px }',
  });

  // A wheel event can finish before the compositor updates the offset.
  const movesHorizontally = async () => {
    expect(await shiftWheel(page, list, 0, 80)).toBe(false);
    return list.evaluate(async (el) => {
      const deadline = performance.now() + 500;
      while (!el.scrollLeft && performance.now() < deadline) {
        await new Promise(requestAnimationFrame);
      }
      return el.scrollLeft > 0;
    });
  };

  // Firefox can ignore a pure horizontal delta with Shift. Let the browser decide.
  await toggle.click();
  const nativeMovement = await movesHorizontally();
  await toggle.click();
  await list.evaluate((el) => el.scrollTo(0, 0));

  expect(await movesHorizontally()).toBe(nativeMovement);

  await list.evaluate((el) => el.scrollTo(el.scrollWidth, 0));
  expect(await shiftWheel(page, list, 0, 80)).toBe(true);
  expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
});

test('keeps a late native capture listener from exposing a background list', async ({ page }) => {
  const list = page.getByRole('list', { name: 'Outside' });
  await page.evaluate(() => {
    const other = document.createElement('div');
    other.id = 'background';
    other.innerHTML = '<div style="height:600px">Background</div>';
    other.style.cssText =
      'position:fixed;inset:10px auto auto 10px;width:220px;height:120px;overflow:auto';
    document.body.appendChild(other);
  });
  const external = page.locator('#background');
  expect(await wheel(page, external, 90)).toBe(true);
  await page.evaluate(() => document.addEventListener('wheel', (ev) => ev.stopPropagation(), true));
  expect(await wheel(page, external, 90)).toBe(true);
  expect(await scrollTop(external)).toBe(0);
  expect(await scrollTop(list)).toBe(0);
});

test('keeps the original wheel blocked when a native handler dispatches another wheel', async ({
  page,
}) => {
  await page.addStyleTag({ content: 'body { min-height: 200vh }' });
  await page.evaluate(() => {
    document.addEventListener(
      'wheel',
      () => {
        document.body.dispatchEvent(
          new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 10 }),
        );
      },
      { capture: true, once: true },
    );
  });
  expect(await wheel(page, page.locator('h1'), 80)).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('only chains a positioned child to a list that contains its layout', async ({ page }) => {
  await page.addStyleTag({
    content: `
      body {min-height: 200vh}
      ol[aria-label="Inside"] li:first-child {position:fixed; top:5px; left:5px; width:140px; background:white; z-index:1}
    `,
  });
  const list = page.getByRole('list', { name: 'Inside' });
  const child = list.locator('li').first();
  const checkPosition = async (position: 'fixed' | 'absolute' | 'sticky') => {
    await child.evaluate((el, value) => {
      el.style.position = value;
    }, position);
    expect(await wheel(page, child, 60)).toBe(position !== 'sticky');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  };
  await checkPosition('fixed');
  await checkPosition('absolute');
  await checkPosition('sticky');
  await expect.poll(() => scrollTop(list)).toBeGreaterThan(0);

  await list.evaluate((el) => {
    el.scrollTop = 0;
    el.style.transform = 'translateZ(0)';
  });
  await child.evaluate((el) => {
    el.style.position = 'fixed';
  });
  expect(await wheel(page, child, 60)).toBe(false);
  await expect.poll(() => scrollTop(list)).toBeGreaterThan(0);
});

test('ignores positioning on a display: contents wrapper inside a scroll area', async ({
  page,
}) => {
  const list = page.getByRole('list', { name: 'Inside' });
  await list.evaluate((el) => {
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'display: contents; position: absolute';
    const row = document.createElement('div');
    row.textContent = 'Wrapped row';
    wrapper.appendChild(row);
    el.prepend(wrapper);
  });

  expect(await wheel(page, list.getByText('Wrapped row'), 60)).toBe(false);
  await expect.poll(() => scrollTop(list)).toBeGreaterThan(0);
});

test('scrolls a fixed child itself and stops at its edge', async ({ page }) => {
  await page.addStyleTag({ content: 'body {min-height:200vh}' });
  const list = page.getByRole('list', { name: 'Inside' });
  await list.evaluate((el) => {
    const child = document.createElement('div');
    child.id = 'floating';
    child.style.cssText =
      'position:fixed;top:10px;left:10px;width:180px;height:110px;overflow:auto';
    child.innerHTML = '<div style="height:600px">Floating list</div>';
    el.appendChild(child);
  });
  const child = page.locator('#floating');
  expect(await wheel(page, child, 60)).toBe(false);
  await expect.poll(() => scrollTop(child)).toBeGreaterThan(0);
  await child.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await wheel(page, child, 60)).toBe(true);
  expect(await scrollTop(list)).toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('stays locked at a fractional scroll boundary after CSS zoom', async ({ page }) => {
  await page.addStyleTag({ content: 'body {min-height:200vh}' });
  const list = page.getByRole('list', { name: 'Inside' });
  await list.evaluate((el) => {
    el.style.cssText = 'zoom:1.1;height:120.5px';
    el.innerHTML = '<div style="height:600px"></div>';
    el.scrollTop = el.scrollHeight;
  });
  expect(await scrollTop(list)).toBeGreaterThan(470);
  expect(await wheel(page, list, 60)).toBe(true);
  expect(await wheel(page, list, 60)).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

// Give each layout a fresh page so wheel gestures cannot carry over between axes.
test.describe('handles reversed flex wrapping and vertical writing modes', () => {
  [
    {
      name: 'wrap-reverse',
      layout: 'display: flex; flex-flow: row wrap-reverse; align-content: flex-start',
    },
    { name: 'vertical-rl', layout: 'writing-mode: vertical-rl', horizontal: true },
    {
      name: 'vertical-lr with RTL',
      layout: 'writing-mode: vertical-lr; direction: rtl',
      item: 'width: 80px; height: 900px',
    },
  ].forEach(({ name, layout, horizontal = false, item = 'width: 100%' }) => {
    test(name, async ({ page }) => {
      const list = page.getByRole('list', { name: 'Inside' });
      await page.addStyleTag({
        content: `
          ol[aria-label="Inside"] { width: 280px; ${layout} }
          ol[aria-label="Inside"] li { flex: none; ${item} }
        `,
      });

      const offset = () => list.evaluate((el, x) => (x ? el.scrollLeft : el.scrollTop), horizontal);
      const scroll = (delta: number) =>
        horizontal ? wheel(page, list, 0, delta) : wheel(page, list, delta);

      await list.evaluate((el) => el.scrollTo(0, 0));
      await expect.poll(offset).toBe(0);
      expect(await scroll(60), 'Block +60 at the start of the list').toBe(true);
      expect(await offset()).toBe(0);
      expect(await scroll(-60), 'Allow -60 into the list').toBe(false);
      await expect.poll(offset).toBeLessThan(0);
    });
  });
});

test('keeps a small horizontal delta in Shift + wheel from exposing the background', async ({
  page,
  browserName,
}) => {
  await page.addStyleTag({ content: 'body {min-width:200vw} main {width:960px;margin-left:10px}' });
  const list = page.getByRole('list', { name: 'Inside' });
  expect(await shiftWheel(page, list, 60, 1)).toBe(browserName === 'firefox');
  if (browserName !== 'firefox') {
    await expect.poll(() => scrollTop(list)).toBeGreaterThan(0);
  }
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
});
