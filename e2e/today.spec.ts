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

  test('a new student waits on the list until they join a group', async ({ page, request }) => {
    const login = await request.post('/api/v1/auth/login', { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const lastName = `Czekająca${Date.now()}`;
    const created = await request.post('/api/v1/users', {
      headers,
      data: { email: `e2e.${Date.now()}@test.academy`, password: 'Student1234!', firstName: 'Ewa', lastName, role: 'STUDENT', phone: '500600700' },
    });
    expect(created.status()).toBe(201);
    const { id } = await created.json();

    try {
      await loginAsAdmin(page);
      const list = page.getByRole('region', { name: 'Czekają na ustalenie grupy' });
      await expect(list).toBeVisible();
      const more = list.getByRole('button', { name: /Pokaż wszystkie/ });
      if (await more.isVisible()) await more.click();
      const row = list.getByRole('listitem').filter({ hasText: lastName });
      await expect(row.getByRole('link', { name: '500600700' })).toHaveAttribute('href', 'tel:500600700');
      await row.getByRole('link', { name: lastName }).click();

      await page.getByLabel('Grupa', { exact: true }).click();
      await page.getByRole('option').first().click();
      await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
      await expect(page.getByText(/Zapisano do grupy/)).toBeVisible();

      await page.getByRole('link', { name: /^Dziś/ }).click();
      await expect(page.getByRole('heading', { name: 'Wymaga reakcji' })).toBeVisible();
      await expect(page.getByText(lastName)).toHaveCount(0);
    } finally {
      const { studentGroups } = await (await request.get(`/api/v1/users/${id}`, { headers })).json();
      for (const { group } of studentGroups) await request.delete(`/api/v1/groups/${group.id}/students/${id}`, { headers });
      await request.delete(`/api/v1/users/${id}`, { headers });
    }
  });

  test('a parent without a child waits on the list too', async ({ page, request }) => {
    const login = await request.post('/api/v1/auth/login', { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const lastName = `Bezdzietny${Date.now()}`;
    const created = await request.post('/api/v1/users', {
      headers,
      data: { email: `e2e.${Date.now()}@test.academy`, password: 'Parent1234!', firstName: 'Adam', lastName, role: 'PARENT' },
    });
    expect(created.status()).toBe(201);
    const { id } = await created.json();

    try {
      await loginAsAdmin(page);
      const list = page.getByRole('region', { name: 'Czekają na ustalenie grupy' });
      await expect(list).toBeVisible();
      const more = list.getByRole('button', { name: /Pokaż wszystkie/ });
      if (await more.isVisible()) await more.click();
      await list.getByRole('link', { name: lastName }).click();
      await expect(page).toHaveURL(new RegExp(`/admin/students/parents/${id}`));
      await expect(page.getByText('Nie ma przypisanych dzieci.')).toBeVisible();
    } finally {
      await request.delete(`/api/v1/users/${id}`, { headers });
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
