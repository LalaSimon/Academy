import { test, expect } from '@playwright/test';
import { loginAsAdmin } from './helpers/auth';

test.describe('Classes — list view', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/admin/classes?widok=lista');
  });

  test('shows classes page with add button', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Kalendarz' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Dodaj zajęcia' })).toBeVisible();
  });

  test('creates a single class and shows it in the list', async ({ page }) => {
    await page.getByRole('button', { name: 'Dodaj zajęcia' }).click();

    // Uwaga: kalendarz DatePickera też ma role="dialog" — zawężamy po nazwie
    const modal = page.getByRole('dialog', { name: 'Nowe zajęcia' });
    await expect(modal).toBeVisible();

    const title = `E2E Nowe Zajęcia ${Date.now()}`;
    await modal.getByLabel('Tytuł').fill(title);

    // Select group (Radix UI Select trigger has role="combobox")
    await modal.getByRole('combobox').first().click();
    await page.getByRole('option', { name: /E2E Angielski/i }).click();

    // Set date (tomorrow at 11:00) — date przez kalendarz (data-day), godzina osobno
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const pad = (n: number) => String(n).padStart(2, '0');
    const dayKey = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
    await modal.getByLabel('Data i godzina').click();
    await page.locator(`td[data-day="${dayKey}"] button`).click();
    await modal.getByLabel('Godzina', { exact: true }).fill('11:00');

    await modal.getByRole('button', { name: 'Utwórz zajęcia' }).click();

    await expect(modal).not.toBeVisible({ timeout: 5_000 });
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 5_000 });
    // Wiersz zajęć grupowych pokazuje nazwę grupy, nie „undefined undefined (1:1)”.
    await expect(page.getByText(/^E2E Angielski A1 · do /).first()).toBeVisible();
    await expect(page.getByText('undefined')).toHaveCount(0);
  });

  test('creates a 1:1 class for a student found by e-mail', async ({ page }) => {
    await page.getByRole('button', { name: 'Dodaj zajęcia' }).click();
    const modal = page.getByRole('dialog', { name: 'Nowe zajęcia' });
    await modal.getByRole('button', { name: 'Dla ucznia (1:1)' }).click();
    await modal.getByLabel('Tytuł').fill(`E2E 1:1 ${Date.now()}`);
    await modal.getByLabel('Data i godzina').click();
    await page.locator('td[data-day] button:enabled').last().click();
    await modal.getByRole('button', { name: 'Utwórz zajęcia' }).click();
    await expect(modal.getByText('Wybierz grupę albo ucznia')).toBeVisible();

    await modal.getByRole('combobox', { name: 'Uczeń' }).fill('student@test.academy');
    await page.getByRole('option', { name: 'student@test.academy' }).click();
    const saved = page.waitForResponse((r) => r.url().endsWith('/api/v1/classes') && r.request().method() === 'POST');
    await modal.getByRole('button', { name: 'Utwórz zajęcia' }).click();
    const response = await saved;
    expect(response.status()).toBe(201);
    const { id, student } = await response.json();
    await expect(modal).toBeHidden();
    const removed = await page.request.delete(`/api/v1/classes/${id}`, { headers: { Authorization: response.request().headers().authorization } });
    expect(removed.ok()).toBe(true);
    expect(student).toBeTruthy();
  });
});

test.describe('Attendance — marking', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/admin/classes?widok=lista');
  });

  test('marks attendance in the class panel, also before the class', async ({ page }) => {
    // Zajęcia z seeda są jutro, więc obejmują też zaznaczanie z wyprzedzeniem
    await page.getByRole('button', { name: 'E2E Scheduled Class', exact: true }).first().click();

    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible({ timeout: 3_000 });
    await expect(modal.getByRole('heading', { name: 'Obecność' })).toBeVisible();
    await modal.getByRole('button', { name: 'Zaznacz wcześniej' }).click();

    // Bez zaznaczenia nie ma czego zapisać
    await expect(modal.getByRole('button', { name: 'Zapisz' })).toBeDisabled();
    await modal.getByRole('button', { name: 'Obecny', exact: true }).first().click();
    await modal.getByRole('button', { name: 'Zapisz' }).click();
    await expect(page.getByText('Obecność zapisana')).toBeVisible();

    // Close the modal
    await modal.getByRole('button', { name: 'Zamknij' }).click();
    await expect(modal).not.toBeVisible({ timeout: 5_000 });
  });
});

test.describe('Classes — mode toggle', () => {
  test('ClassFormModal switches between group and student mode', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/admin/classes');
    await page.getByRole('button', { name: 'Dodaj zajęcia' }).click();

    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Dla grupy' })).toBeVisible();

    await modal.getByRole('button', { name: /Dla ucznia/ }).click();
    await expect(modal.getByText('Uczeń')).toBeVisible();
  });
});
