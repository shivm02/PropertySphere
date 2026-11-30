import { test, expect } from '@playwright/test';

test.describe('PropertySphere End-to-End Journeys', () => {
  test('loads geospatial listings search and opens listing dossier', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('PropertySphere')).toBeVisible();
    await page.getByRole('link', { name: /Inspect Dossier/i }).first().click();
    await expect(page.getByText(/Back to Listings/i)).toBeVisible();
  });
  test('signs in as Owner and views FastAPI portfolio analytics', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /Meera Nair/i }).click();
    await expect(page).toHaveURL(/\/owner/);
    await expect(page.getByText(/Occupancy Rate/i)).toBeVisible();
  });
});
