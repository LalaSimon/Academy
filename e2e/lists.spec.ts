import { test, expect } from '@playwright/test';
import { loginAsAdmin } from './helpers/auth';

test.describe('Listy admina', () => {
  test.beforeEach(async ({ page }) => loginAsAdmin(page));

  test('szukanie nie chowa listy na czas ładowania', async ({ page }) => {
    await page.goto('/admin/students');
    const rows = page.locator('tbody tr');
    await expect(rows.filter({ has: page.getByRole('link') }).first()).toBeVisible();

    // Wstrzymana odpowiedź pokazuje dokładnie to, co widać między literami
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/v1/users?*search=*', async (route) => {
      await held;
      await route.continue();
    });

    const header = page.locator('thead');
    const before = await header.boundingBox();
    const requested = page.waitForRequest('**/api/v1/users?*search=*');
    await page.getByRole('searchbox', { name: 'Szukaj osoby' }).pressSequentially('student@test', { delay: 20 });
    await requested;
    await expect(rows.first().getByRole('link').first()).toBeVisible();
    expect(await header.boundingBox()).toEqual(before);

    release();
    await expect(rows).toHaveCount(1);
    expect(await header.boundingBox()).toEqual(before);
  });

  test('klik w wiersz otwiera ucznia, a karta grupy grupę', async ({ page }) => {
    await page.goto('/admin/students');
    // Adres e-mail, nie link: ma działać cały wiersz
    await page.getByText('student@test.academy', { exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/students\/.+/);
    await page.getByRole('link', { name: 'Obecność', exact: true }).click();
    await expect(page).toHaveURL(/widok=obecnosc/);

    await page.goto('/admin/groups');
    await page.getByRole('link', { name: 'E2E Angielski A1', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/groups\/e2e-group-1/);
    await page.getByRole('link', { name: /^Uczniowie \d/ }).click();
    await page.getByRole('cell', { name: 'student@test.academy', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/students\/.+/);
  });

  test('a parent and a child can be erased from their profiles', async ({ page, request }) => {
    const login = await request.post('/api/v1/auth/login', {
      data: { email: process.env.TEST_ADMIN_EMAIL ?? 'admin@test.academy', password: process.env.TEST_ADMIN_PASSWORD ?? 'Admin1234!' },
    });
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const stamp = Date.now();
    const password = 'Student1234!';
    const created = await request.post('/api/v1/users', {
      headers,
      data: {
        email: `e2e.child.${stamp}@test.academy`, password, firstName: 'Dziecko', lastName: `Usuwane${stamp}`, role: 'STUDENT', isMinor: true,
        parentData: { email: `e2e.parent.${stamp}@test.academy`, password, firstName: 'Rodzic', lastName: `Usuwany${stamp}` },
      },
    });
    expect(created.status()).toBe(201);
    const { id } = await created.json();
    page.on('dialog', (dialog) => dialog.accept());

    await page.goto('/admin/students?widok=rodzice');
    await page.getByRole('searchbox', { name: 'Szukaj osoby' }).fill(`Usuwany${stamp}`);
    await page.getByText(`e2e.parent.${stamp}@test.academy`).click();
    await expect(page).toHaveURL(/\/admin\/students\/parents\/.+/);
    const parentUrl = page.url();

    // Answered here, so that the test sends no real mail
    await page.route('**/api/v1/auth/resend-verification/*', (route) => route.fulfill({ status: 204 }));
    await page.getByRole('button', { name: 'Wyślij link potwierdzający' }).click();
    await expect(page.getByText(`Link wysłany na e2e.parent.${stamp}@test.academy`)).toBeVisible();

    // The child still depends on this account
    await page.getByRole('button', { name: 'Usuń', exact: true }).click();
    await expect(page.getByText(/Najpierw usuń konta dzieci/)).toBeVisible();

    await page.getByRole('link', { name: `Dziecko Usuwane${stamp}` }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/students/${id}`));
    await page.getByRole('button', { name: 'Usuń', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/students$/);

    await page.goto(parentUrl);
    await expect(page.getByText('Nie ma przypisanych dzieci.')).toBeVisible();
    await page.getByRole('button', { name: 'Usuń', exact: true }).click();
    await expect(page).toHaveURL(/widok=rodzice/);
    expect((await request.get(`/api/v1/users/${parentUrl.split('/').pop()}`, { headers })).status()).toBe(404);
  });

  test('z profilu ucznia można zapisać go do grupy i wypisać', async ({ page, request }) => {
    const login = await request.post('/api/v1/auth/login', {
      data: { email: process.env.TEST_ADMIN_EMAIL ?? 'admin@test.academy', password: process.env.TEST_ADMIN_PASSWORD ?? 'Admin1234!' },
    });
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const seeded = await (await request.get('/api/v1/groups/e2e-group-1', { headers })).json();
    const name = `Zapis ${Date.now()}`;
    const created = await request.post('/api/v1/groups', { headers, data: { name, language: 'EN', teacherId: seeded.teacher.id } });
    expect(created.ok()).toBeTruthy();
    const groupId = (await created.json()).id;

    try {
      await page.goto('/admin/students');
      await page.getByText('student@test.academy', { exact: true }).click();
      await page.getByRole('combobox', { name: 'Grupa' }).click();
      await page.getByRole('option', { name: new RegExp(`^${name}`) }).click();
      await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
      await expect(page.getByRole('link', { name, exact: true })).toBeVisible();

      page.on('dialog', (d) => d.accept());
      await page.getByRole('button', { name: `Wypisz z grupy: ${name}` }).click();
      await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0);
    } finally {
      await request.delete(`/api/v1/groups/${groupId}`, { headers });
    }
  });

  test('klik w zajęcia otwiera panel, a przyciski w wierszu działają osobno', async ({ page }) => {
    await page.goto('/admin/classes?widok=lista');
    await page.getByRole('button', { name: 'E2E Scheduled Class', exact: true }).first().click();
    await expect(page.getByRole('dialog', { name: 'E2E Scheduled Class' })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto('/admin/groups');
    await page.getByRole('button', { name: 'Edytuj: E2E Angielski A1', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/groups$/);
  });
});
