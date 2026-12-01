import { test, expect } from '@playwright/test';

test('loads application root without uncaught page errors', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/');
  await expect(page.locator('#root')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
