import { test, expect } from '@playwright/test';
import { loginAsAdmin } from './helpers/auth';

const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL ?? 'admin@test.academy';
const ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD ?? 'Admin1234!';

test.describe('Ekran „Dziś”', () => {
  test('zaległa obecność znika z listy dopiero po zapisie', async ({ page, request }) => {
    const login = await request.post('/api/v1/auth/login', {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const seeded = await (await request.get('/api/v1/classes/e2e-class-1', { headers })).json();
    const title = `E2E Dziś ${Date.now()}`;
    const created = await request.post('/api/v1/classes', {
      headers,
      data: {
        title,
        groupId: seeded.group.id,
        // Wczoraj, żeby test nie zależał od pory dnia
        scheduledAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        durationMin: 60,
      },
    });
    expect(created.status()).toBe(201);
    const { id } = await created.json();

    try {
      await loginAsAdmin(page);
      await expect(page).toHaveURL(/\/admin$/);
      const task = page.getByRole('button', { name: `Zaznacz obecność: ${title}` });
      await task.click();

      const panel = page.getByRole('dialog', { name: title });
      await expect(panel.getByRole('button', { name: 'Zapisz obecność' })).toBeDisabled();

      // Samo otwarcie listy nie może niczego zapisać (dawniej: cała grupa nieobecna)
      const afterOpen = await (await request.get(`/api/v1/classes/${id}`, { headers })).json();
      expect(afterOpen.attendances).toEqual([]);

      for (const present of await panel.getByRole('button', { name: 'Obecny', exact: true }).all()) {
        await present.click();
      }
      await panel.getByRole('button', { name: 'Zapisz obecność' }).click();
      await expect(page.getByText('Obecność zapisana')).toBeVisible();
      await panel.getByRole('button', { name: 'Zamknij' }).click();
      await expect(task).toHaveCount(0);
    } finally {
      const removed = await request.delete(`/api/v1/classes/${id}`, { headers });
      expect(removed.ok()).toBeTruthy();
    }
  });

  test('na telefonie menu otwiera wszystkie strony', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await loginAsAdmin(page);
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Materiały' }).click();
    await expect(page).toHaveURL(/\/admin\/materials/);
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0);
  });
});
