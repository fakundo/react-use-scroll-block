import type { Locator, Page } from '@playwright/test';

export const scrollTop = (list: Locator) => list.evaluate((el) => el.scrollTop);

const observeInput = async (page: Page, type: 'wheel' | 'touchmove', send: () => Promise<void>) => {
  const event = await page.evaluateHandle(
    (name) => ({
      first: new Promise<Event>((resolve) => {
        window.addEventListener(name, resolve, { once: true, capture: true, passive: true });
      }),
    }),
    type,
  );

  try {
    await send();
    return await event.evaluate(async ({ first }) => {
      const input = await first;
      // Wait until the entire gesture has been sent and the browser has painted.
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return input.defaultPrevented;
    });
  } finally {
    await event.dispose();
  }
};

export const wheel = async (page: Page, list: Locator, deltaY: number, deltaX = 0) => {
  await list.hover();
  return observeInput(page, 'wheel', () => page.mouse.wheel(deltaX, deltaY));
};

export const shiftWheel = async (page: Page, list: Locator, deltaY: number, deltaX = 0) => {
  await page.keyboard.down('Shift');
  try {
    return await wheel(page, list, deltaY, deltaX);
  } finally {
    await page.keyboard.up('Shift');
  }
};

export const swipe = async (page: Page, list: Locator) => {
  await list.hover();
  const box = await list.boundingBox();
  if (!box) {
    throw new Error('Expected a visible list');
  }

  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const client = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', offset = 0) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y: y - offset }],
    });

  try {
    return await observeInput(page, 'touchmove', async () => {
      await send('touchStart');
      await send('touchMove', 50);
      await send('touchMove', 100);
      await send('touchEnd');
    });
  } finally {
    await client.detach();
  }
};
