import { test, expect, type Page } from '@playwright/test';

const TEACHER_EMAIL = 'teacher@test.academy';
const TEACHER_PASSWORD = 'Teacher1234!';

async function loginAsTeacher(page: Page) {
  await page.goto('/login');
  await page.locator('#email').fill(TEACHER_EMAIL);
  await page.locator('#password').fill(TEACHER_PASSWORD);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page).toHaveURL(/\/teacher/, { timeout: 10_000 });
}

test.describe('Portal nauczyciela', () => {
  test('logowanie przenosi nauczyciela na jego dashboard', async ({ page }) => {
    await loginAsTeacher(page);
    await expect(page).toHaveURL(/\/teacher\/dashboard/, { timeout: 10_000 });
    await expect(page.getByRole('heading', { name: /Cześć,/ })).toBeVisible();
  });

  test('menu prowadzi do zajęć, grup i godzin', async ({ page }) => {
    await loginAsTeacher(page);
    const menu = page.getByRole('navigation', { name: 'Główne' });

    await menu.getByRole('link', { name: 'Zajęcia' }).click();
    await expect(page.getByRole('heading', { name: 'Zajęcia', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Minione' }).click();
    await expect(page).toHaveURL(/widok=minione/);

    await menu.getByRole('link', { name: 'Grupy' }).click();
    await expect(page.getByRole('heading', { name: 'Grupy' })).toBeVisible();

    await menu.getByRole('link', { name: 'Godziny' }).click();
    await expect(page.getByRole('heading', { name: 'Godziny' })).toBeVisible();
    await expect(page.getByText(/zakończone zajęcia: \d+/)).toBeVisible();
  });

  test('panel zajęć nie pozwala nauczycielowi nimi zarządzać', async ({ page }) => {
    await loginAsTeacher(page);
    await page.goto('/teacher/classes');
    await page.getByRole('button', { name: 'E2E Scheduled Class', exact: true }).first().click();
    const panel = page.getByRole('dialog');
    await expect(panel.getByRole('heading', { name: 'Obecność' })).toBeVisible();
    await expect(panel.getByRole('button', { name: /Przełóż|Odwołaj|Usuń/ })).toHaveCount(0);
  });

  test('szczegóły grupy pokazują uczniów i materiały', async ({ page }) => {
    await loginAsTeacher(page);
    await page.goto('/teacher/groups');

    // Seed daje nauczycielowi jedną grupę; jeśli jej nie ma, nie ma czego otwierać.
    const firstGroup = page.locator('a[href^="/teacher/groups/"]').first();
    await expect(firstGroup).toBeVisible({ timeout: 10_000 });
    await firstGroup.click();

    await expect(page).toHaveURL(/\/teacher\/groups\/.+/);
    await expect(page.getByRole('heading', { name: /^Uczniowie/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Materiały grupy' })).toBeVisible();
  });

  test('nauczyciel nie ma dostępu do panelu admina', async ({ page }) => {
    await loginAsTeacher(page);
    await page.goto('/admin/teachers');
    await expect(page).toHaveURL(/\/unauthorized/, { timeout: 10_000 });
  });
});
