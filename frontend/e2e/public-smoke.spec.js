import { test, expect } from '@playwright/test';

test.describe('Public pages', () => {
  test('homepage loads and shows clinic branding', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Barnabas Dental/i);
    await expect(page.getByRole('link', { name: /book/i }).first()).toBeVisible();
  });

  test('patient login page loads', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /dashboard|sign/i })).toBeVisible();
  });

  test('demo portal picker loads', async ({ page }) => {
    await page.goto('/demo');
    await expect(page.getByRole('heading', { name: /patient login/i })).toBeVisible();
    await expect(page.getByText(/Administrator|Receptionist|Dentist/i).first()).toBeVisible();
  });
});
