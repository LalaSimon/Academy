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
