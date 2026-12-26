import { test, expect, type APIRequestContext, type Page } from '@playwright/test';

const ADMIN = { email: process.env.TEST_ADMIN_EMAIL ?? 'admin@test.academy', password: process.env.TEST_ADMIN_PASSWORD ?? 'Admin1234!' };
const STUDENT = { email: 'student@test.academy', password: 'Student1234!' };
const PARENT = { email: 'parent@test.academy', password: 'Parent1234!' };
const OWN_GROUP = 'e2e-group-1';

async function token(request: APIRequestContext, user: typeof ADMIN) {
  const res = await request.post('/api/v1/auth/login', { data: user });
  expect(res.ok(), await res.text()).toBeTruthy();
  return { Authorization: `Bearer ${(await res.json()).accessToken}` };
}

async function login(page: Page, user: typeof ADMIN, url: RegExp) {
  await page.goto('/login');
  await page.locator('#email').fill(user.email);
  await page.locator('#password').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page).toHaveURL(url, { timeout: 10_000 });
}

test.describe('Uczeń i rodzic', () => {
  let studentId = '';
  let otherGroupId = '';
  const materials: string[] = [];

  test.beforeAll(async ({ playwright, baseURL }) => {
    const request = await playwright.request.newContext({ baseURL });
    const admin = await token(request, ADMIN);
    const student = await token(request, STUDENT);
    studentId = (await (await request.get('/api/v1/auth/me', { headers: student })).json()).id;

    const own = await (await request.get(`/api/v1/groups/${OWN_GROUP}`, { headers: admin })).json();
    const other = await request.post('/api/v1/groups', { headers: admin, data: { name: `Obca ${Date.now()}`, language: 'Angielski', teacherId: own.teacher.id } });
    otherGroupId = (await other.json()).id;

    for (const groupId of [OWN_GROUP, otherGroupId]) {
      const file = await request.post('/api/v1/materials/upload', {
        headers: admin,
        multipart: { title: `Plik ${groupId}`, file: { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('ok') } },
      });
      expect(file.ok(), await file.text()).toBeTruthy();
      const id = (await file.json()).id as string;
      materials.push(id);
      expect((await request.post(`/api/v1/materials/${id}/groups/${groupId}`, { headers: admin })).ok()).toBeTruthy();
    }
    await request.dispose();
  });

  test.afterAll(async ({ playwright, baseURL }) => {
    const request = await playwright.request.newContext({ baseURL });
    const headers = await token(request, ADMIN);
    for (const id of materials) await request.delete(`/api/v1/materials/${id}`, { headers });
    if (otherGroupId) await request.delete(`/api/v1/groups/${otherGroupId}`, { headers });
    await request.dispose();
  });

  test('rodzic pobierze plik grupy swojego dziecka, ale NIE obcej', async ({ request }) => {
    const headers = await token(request, PARENT);
    expect((await request.get(`/api/v1/materials/${materials[0]}/file`, { headers })).status()).toBe(200);
    expect((await request.get(`/api/v1/materials/${materials[1]}/file`, { headers })).status()).toBe(403);
  });

  test('a parent downloads a copy of their data from the menu', async ({ page }) => {
    await login(page, PARENT, /\/parent\/dashboard/);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Pobierz moje dane' }).click();
    expect((await download).suggestedFilename()).toMatch(/^moje-dane-.*\.xlsx$/);
  });

  test('rodzic ma wszystko o dziecku na jednej stronie', async ({ page }) => {
    await login(page, PARENT, /\/parent\/dashboard/);
    await page.getByRole('main').getByRole('heading').getByRole('link').first().click();
    await expect(page).toHaveURL(new RegExp(`/parent/children/${studentId}$`));

    const tabs = page.getByRole('navigation', { name: 'Dziecko' });
    await tabs.getByRole('link', { name: 'Zajęcia' }).click();
    await page.getByRole('button', { name: 'E2E Scheduled Class', exact: true }).first().click();
    await expect(page.getByRole('dialog', { name: 'E2E Scheduled Class' }).getByRole('heading', { name: 'Materiały na te zajęcia' })).toBeVisible();
    await page.keyboard.press('Escape');
    await tabs.getByRole('link', { name: 'Materiały' }).click();
    await expect(page.getByRole('button', { name: `Plik ${OWN_GROUP}` })).toBeVisible();
  });

  test('powrót z bramki trafia do płatności dziecka i czyści adres', async ({ page }) => {
    await login(page, PARENT, /\/parent\/dashboard/);
    await page.goto(`/parent/children/${studentId}/payments?session_id=x&status=cancelled`);
    await expect(page.getByText('Płatność anulowana.')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/parent/children/${studentId}\\?widok=platnosci$`));
  });

  test('uczeń widzi najbliższe zajęcia i swoją obecność', async ({ page }) => {
    await login(page, STUDENT, /\/student\/dashboard/);
    await expect(page.getByRole('region', { name: 'Najbliższe zajęcia' })).toBeVisible();
    await page.goto('/student/attendance');
    await expect(page).toHaveURL(/\/student\/classes\?widok=obecnosc/);
    await expect(page.getByRole('combobox', { name: 'Okres' })).toBeVisible();
  });
});
