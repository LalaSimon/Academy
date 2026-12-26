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

  test('a second child can be added to a parent who already has an account', async ({ page, request }) => {
    const login = await request.post('/api/v1/auth/login', {
      data: { email: process.env.TEST_ADMIN_EMAIL ?? 'admin@test.academy', password: process.env.TEST_ADMIN_PASSWORD ?? 'Admin1234!' },
    });
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const stamp = Date.now();
    const parentEmail = `e2e.family.${stamp}@test.academy`;
    const created = await request.post('/api/v1/users', {
      headers,
      data: { email: parentEmail, password: 'Parent1234!', firstName: 'Monika', lastName: `Rodzinna${stamp}`, role: 'PARENT' },
    });
    expect(created.status()).toBe(201);
    const parentId = (await created.json()).id;

    await page.goto('/admin/students');
    await page.getByRole('button', { name: 'Dodaj ucznia' }).click();
    const form = page.getByRole('dialog');
    await form.getByRole('button', { name: 'Uczeń niepełnoletni' }).click();
    await form.locator('[name=firstName]').fill('Drugie');
    await form.locator('[name=lastName]').fill(`Rodzinne${stamp}`);
    await form.locator('[name=email]').fill(`e2e.second.${stamp}@test.academy`);
    await form.locator('[name=password]').fill('Student1234!');
    await form.getByRole('button', { name: /Dodaj rodzica/ }).click();
    await form.locator('[name=parentFirstName]').fill('Monika');
    await form.locator('[name=parentLastName]').fill('Rodzinna');
    await form.locator('[name=parentEmail]').fill(parentEmail);
    await form.locator('[name=parentPassword]').fill('Another1234!');
    await form.getByRole('button', { name: 'Utwórz' }).click();
    await expect(form.getByText(`Ten e-mail ma już konto: Monika Rodzinna${stamp}.`)).toBeVisible();
    await form.getByRole('button', { name: 'Przypisz dziecko' }).click();
    await expect(form).toBeHidden();

    await page.goto(`/admin/students/parents/${parentId}`);
    const child = page.getByRole('link', { name: `Drugie Rodzinne${stamp}` });
    await expect(child).toBeVisible();

    // Editing a child must not turn the account into an adult one
    const childId = (await child.getAttribute('href'))!.split('/').pop();
    await child.click();
    page.on('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Odłącz' }).click();
    const picker = page.getByRole('combobox', { name: 'Rodzic' });
    await picker.fill(`Rodzinna${stamp} Monika`);
    await page.getByRole('option', { name: parentEmail }).click();
    await expect(picker).toHaveValue(`Monika Rodzinna${stamp}`);
    await page.getByRole('button', { name: 'Przypisz' }).click();
    await expect(page.getByRole('link', { name: `Monika Rodzinna${stamp}` })).toBeVisible();

    await page.getByRole('button', { name: 'Edytuj' }).click();
    await form.locator('[name=phone]').fill('500 000 099');
    await form.getByRole('button', { name: 'Zapisz zmiany' }).click();
    await expect(form).toBeHidden();
    const saved = await (await request.get(`/api/v1/users/${childId}`, { headers })).json();
    expect(saved).toMatchObject({ isMinor: true, phone: '500 000 099' });

    for (const id of [childId, parentId])
      expect((await request.delete(`/api/v1/users/${id}`, { headers })).ok()).toBe(true);
  });

  test('z profilu ucznia można zapisać go do grupy i wypisać', async ({ page, request }) => {
    const login = await request.post('/api/v1/auth/login', {
      data: { email: process.env.TEST_ADMIN_EMAIL ?? 'admin@test.academy', password: process.env.TEST_ADMIN_PASSWORD ?? 'Admin1234!' },
    });
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const seeded = await (await request.get('/api/v1/groups/e2e-group-1', { headers })).json();
    const name = `Zapis ${Date.now()}`;
    const created = await request.post('/api/v1/groups', { headers, data: { name, language: 'Angielski', teacherId: seeded.teacher.id } });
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

  test('the group page warns when the group is full and says when saving fails', async ({ page, request }) => {
    const login = await request.post('/api/v1/auth/login', {
      data: { email: process.env.TEST_ADMIN_EMAIL ?? 'admin@test.academy', password: process.env.TEST_ADMIN_PASSWORD ?? 'Admin1234!' },
    });
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const seeded = await (await request.get('/api/v1/groups/e2e-group-1', { headers })).json();
    const created = await request.post('/api/v1/groups', {
      headers,
      data: { name: `Pełna ${Date.now()}`, language: 'Angielski', teacherId: seeded.teacher.id, maxStudents: 1 },
    });
    expect(created.ok()).toBeTruthy();
    const groupId = (await created.json()).id;
    const student = await request.post('/api/v1/users', {
      headers,
      data: { email: `e2e.full.${Date.now()}@test.academy`, password: 'Student1234!', firstName: 'Drugi', lastName: 'Pełny', role: 'STUDENT', isMinor: true },
    });
    expect(student.ok()).toBeTruthy();
    const second = await student.json();

    try {
      await page.goto(`/admin/groups/${groupId}`);
      await page.getByRole('button', { name: 'Dodaj ucznia' }).click();
      const modal = page.getByRole('dialog', { name: 'Dodaj ucznia do grupy' });
      const pick = async (email: string) => {
        await modal.getByPlaceholder('Szukaj ucznia...').fill(email);
        await modal.getByRole('button', { name: email }).click();
      };

      const enrolUrl = `**/api/v1/groups/${groupId}/students/*`;
      await page.route(enrolUrl, (route) => route.fulfill({ status: 500 }));
      await pick('student@test.academy');
      await expect(page.getByText('Nie udało się zapisać ucznia')).toBeVisible();
      await expect(modal).toBeVisible();
      await page.unroute(enrolUrl);
      await pick('student@test.academy');
      await expect(page.getByText(/^Zapisano: /)).toBeVisible();
      await expect(modal).toBeHidden();

      const members = async () => (await (await request.get(`/api/v1/groups/${groupId}`, { headers })).json()).students.length;
      const questions: string[] = [];
      page.once('dialog', (d) => { questions.push(d.message()); void d.dismiss(); });
      await page.getByRole('button', { name: 'Dodaj ucznia' }).click();
      await pick(second.email);
      await expect.poll(() => questions).toEqual(['Grupa jest pełna (1 z 1). Zapisać mimo to?']);
      expect(await members()).toBe(1);

      page.once('dialog', (d) => void d.accept());
      await pick(second.email);
      await expect(modal).toBeHidden();
      expect(await members()).toBe(2);
    } finally {
      await request.delete(`/api/v1/groups/${groupId}`, { headers });
      await request.delete(`/api/v1/users/${second.id}`, { headers });
    }
  });

  test('a group gets its language and level from a list', async ({ page }) => {
    await page.goto('/admin/groups');
    await page.getByRole('button', { name: 'Dodaj grupę' }).click();
    const form = page.getByRole('dialog', { name: 'Nowa grupa' });
    await form.getByLabel('Nazwa grupy').fill(`Lista ${Date.now()}`);
    await expect(form.getByRole('combobox', { name: 'Język' })).toContainText('Angielski');
    await form.getByRole('combobox', { name: 'Poziom' }).click();
    await expect(page.getByRole('option')).toHaveText(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    await page.getByRole('option', { name: 'B2' }).click();
    await form.getByRole('combobox').nth(2).click();
    await page.getByRole('option').first().click();

    const saved = page.waitForResponse((r) => r.url().endsWith('/api/v1/groups') && r.request().method() === 'POST');
    await form.getByRole('button', { name: 'Utwórz grupę' }).click();
    const response = await saved;
    const group = await response.json();
    const headers = { Authorization: response.request().headers().authorization };
    await expect(form).toBeHidden();
    expect((await page.request.delete(`/api/v1/groups/${group.id}`, { headers })).ok()).toBe(true);
    expect(group).toMatchObject({ language: 'Angielski', level: 'B2' });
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
