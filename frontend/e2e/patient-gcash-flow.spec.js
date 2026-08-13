import { test, expect } from '@playwright/test';

/**
 * Full patient → GCash flow (requires running backend + test accounts).
 *
 * Set env vars then run:
 *   PLAYWRIGHT_PATIENT_EMAIL=... PLAYWRIGHT_PATIENT_PASSWORD=... npm run test:e2e -- e2e/patient-gcash-flow.spec.js
 */
const patientEmail = process.env.PLAYWRIGHT_PATIENT_EMAIL;
const patientPassword = process.env.PLAYWRIGHT_PATIENT_PASSWORD;

test.describe('Patient GCash flow', () => {
  test.skip(
    !patientEmail || !patientPassword,
    'Set PLAYWRIGHT_PATIENT_EMAIL and PLAYWRIGHT_PATIENT_PASSWORD to run this flow.',
  );

  test('patient can open book page after login', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(patientEmail);
    await page.getByLabel(/password/i).fill(patientPassword);
    await page.getByRole('button', { name: /sign in|log in|login/i }).click();

    await page.waitForURL(/\/patient\//, { timeout: 15_000 });
    await page.goto('/patient/book');
    await expect(page.getByRole('heading', { name: /book appointment/i })).toBeVisible();
  });
});
