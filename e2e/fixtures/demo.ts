import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export const openLockedDemo = async ({ page }: { page: Page }) => {
  await page.goto('/e2e/app/');

  const toggle = page.getByRole('button');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
};
