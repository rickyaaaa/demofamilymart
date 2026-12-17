import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createHmac, randomUUID, scryptSync } from 'node:crypto';
import { createConnection } from 'mysql2/promise';
const admin = { email: 'admin@familymart.demo', password: 'FamilyMart-QA-Only-2026!', remember: true };
const viewer = {
  email: 'viewer@familymart.demo',
  password: 'FamilyMart-Viewer-QA-2026!',
  remember: false,
};
const shot = async (page: Page, name: string) => {
  if (process.env.PITCH_SCREENSHOT_DIR)
    await page.screenshot({
      path: path.join(process.env.PITCH_SCREENSHOT_DIR, name + '.png'),
      animations: 'disabled',
    });
};

test('server authorization, password validation, and viewer role', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  await shot(page, 'login-desktop');
  await page.getByLabel('Email address').fill(admin.email);
  await page.getByLabel('Password', { exact: true }).fill('invalid');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Email or password is incorrect' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  expect((await page.request.post('/api/login', { data: viewer })).ok()).toBeTruthy();
  await page.goto('/login');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  expect((await page.request.post('/api/demo-reset', { data: { confirm: true } })).status()).toBe(403);
  expect((await page.request.get('/api/workspace')).status()).toBe(403);
  await page.goto('/redeem');
  await expect(page.getByRole('alert').filter({ hasText: 'Only Admin and Presenter' })).toBeVisible();
  const presenter = {
    email: 'presenter@familymart.demo',
    password: 'FamilyMart-Presenter-QA-2026!',
    remember: false,
  };
  expect((await page.request.post('/api/login', { data: presenter })).ok()).toBeTruthy();
  expect((await page.request.get('/api/workspace')).status()).toBe(200);
  expect((await page.request.post('/api/demo-reset', { data: { confirm: true } })).status()).toBe(403);
});

test('portal drafts stay isolated and saved banner and access choices reach QR visitors', async ({
  page,
  browser,
  baseURL,
}) => {
  expect((await page.request.post('/api/login', { data: admin })).ok()).toBeTruthy();
  const { settings, campaigns } = await (await page.request.get('/api/workspace')).json();
  const campaign = campaigns.find((item: { id: string }) => item.id === 'kampanye-kopi');
  const frame = page.frameLocator('iframe[title="Live mobile portal preview"]');
  const previewPosts: string[] = [];
  page.on('request', (req) => {
    if (req.url().endsWith('/api/journey')) previewPosts.push(req.url());
  });
  try {
    await page.goto('/dashboard/campaigns/kampanye-kopi');
    await page.getByRole('button', { name: 'Edit campaign' }).click();
    for (const format of ['small', 'medium', 'full']) {
      await page.locator('input[name=banner-format][value=' + format + ']').check();
      await expect(frame.locator('.portal-creative--' + format)).toBeVisible();
    }
    const portal = '/api/portal?store=FM-DEMO-001';
    expect((await (await page.request.get(portal)).json()).campaign.bannerFormat).toBe('medium');
    await page.getByRole('button', { name: 'Publish campaign' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByText('Campaign saved.', { exact: true })).toBeVisible();
    await page.goto('/dashboard/settings');
    await page.getByLabel('Enable Direct access').check();
    await page.getByLabel('Default Direct access').check();
    await expect(frame.getByText(/Cukup setujui/)).toBeVisible();
    for (const name of ['Phone number', 'Email', 'WiFi account']) {
      await page.getByLabel('Enable ' + name).uncheck();
    }
    await expect(page.getByLabel('Enable Direct access')).toBeDisabled();
    await expect(frame.getByRole('radio')).toHaveCount(0);
    await frame.getByRole('checkbox').nth(0).check();
    await frame.getByRole('checkbox').nth(1).check();
    await frame.getByText('Lanjutkan', { exact: true }).click();
    await expect(frame.locator('.portal-creative--full')).toBeVisible();
    expect(previewPosts).toEqual([]);
    const save = async () => {
      await page.getByRole('button', { name: 'Save portal settings' }).click();
      await expect(page.getByText('Portal settings saved.')).toBeVisible();
    };
    await save();
    await page.reload();
    await expect(page.getByLabel('Default Direct access')).toBeChecked();
    const invalid = await page.request.post('/api/settings', {
      data: { ...settings, access: { methods: ['email'], defaultMethod: 'phone' } },
    });
    expect(invalid.status()).toBe(400);
    const store = 'FM-DEMO-001';
    await page.request.post('/api/journey', { data: { store, step: 'open', via: 'QR code' } });
    const blocked = await page.request.post('/api/journey', {
      data: {
        store,
        step: 'consent',
        method: 'phone',
        phone: '81200000009',
        terms: true,
        privacy: true,
        marketing: false,
      },
    });
    expect(blocked.status()).toBe(409);
    for (const name of ['Phone number', 'Email', 'WiFi account'])
      await page.getByLabel('Enable ' + name).check();
    await save();
    await Promise.all(
      ['email', 'account', 'direct'].map(async (method) => {
        const phone = await browser.newPage({
          viewport: { width: 320, height: 740 },
          isMobile: true,
          hasTouch: true,
        });
        try {
          await phone.goto(baseURL + '/connect?store=' + store + '&via=qr&banner=small&form=demo');
          await phone.getByText('Hubungkan sekarang').click();
          await expect(phone.getByRole('radio', { name: 'Langsung' })).toBeChecked();
          if (method === 'email') {
            await phone.getByText('Email', { exact: true }).click();
            await phone.getByLabel('Alamat email').fill('demo@example.org');
          } else if (method === 'account') {
            await phone.getByText('Akun WiFi', { exact: true }).click();
            await phone.getByLabel('Username WiFi').fill('demo-user');
            await phone.getByLabel('Password WiFi', { exact: true }).fill('demo-pass');
          }
          expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
            320,
          );
          await phone.getByRole('checkbox').nth(0).check();
          await phone.getByRole('checkbox').nth(1).check();
          const consent = phone.waitForRequest(
            (req) => req.url().endsWith('/api/journey') && req.postDataJSON().step === 'consent',
          );
          const next = phone.getByRole('button', { name: 'Lanjutkan' });
          await next.click();
          expect((await consent).postDataJSON()).toEqual({
            store,
            method,
            step: 'consent',
            terms: true,
            privacy: true,
            marketing: false,
          });
          await expect(phone.locator('.portal-creative--full')).toBeVisible();
          await expect(next).toBeEnabled({ timeout: 15000 });
          await next.click();
          await expect(phone.getByRole('heading', { name: 'Simulasi WiFi terhubung' })).toBeVisible();
        } finally {
          await phone.close();
        }
      }),
    );
  } finally {
    await page.request.post('/api/settings', { data: settings });
    await page.request.post('/api/campaign', { data: campaign });
  }
});

test('published campaign, mobile consent and timer, spin, duplicate reward prevention, cashier and shared activity', async ({
  page,
  browser,
  baseURL,
}) => {
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Failed to load resource'))
      consoleErrors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'FamilyMart WiFi Media Platform' })).toBeVisible();
  await shot(page, 'launcher-desktop');
  const login = await page.request.post('/api/login', { data: admin });
  expect(login.ok()).toBeTruthy();
  expect((await page.request.post('/api/demo-reset', { data: { confirm: true } })).ok()).toBeTruthy();
  const preflight = await (await page.request.get('/api/workspace')).json();
  for (const campaign of preflight.campaigns.filter(
    (c: { name: string; status: string }) => c.name.startsWith('Pitch demo') && c.status === 'Active',
  )) {
    expect(
      (
        await page.request.post('/api/campaign-action', {
          data: { id: campaign.id, operation: 'pause' },
        })
      ).ok(),
    ).toBeTruthy();
  }
  await page.goto('/dashboard');
  await expect(page.getByText('Total WiFi users', { exact: true })).toBeVisible();
  await shot(page, 'dashboard-desktop');
  await page.getByRole('link', { name: 'Campaigns', exact: true }).click();
  await page.getByRole('link', { name: 'New campaign' }).click();
  const title = 'Pitch demo · Kopi Loka Rewards';
  await page.getByLabel('Campaign name', { exact: true }).fill(title);
  await page
    .getByLabel('Description', { exact: true })
    .fill('Kampanye ilustratif untuk pengujian end-to-end.');
  await page.getByLabel('Priority', { exact: true }).fill('200');
  await page.getByLabel('Content duration (seconds)', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Activate ' + title }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Campaign activated.', { exact: true })).toBeVisible();
  const campaignPath = new URL(page.url()).pathname;
  await page.goto('/dashboard/presentation');
  await expect(page.getByText('Sudirman Central · FM-DEMO-001', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Set APP_PUBLIC_URL to a shared host to display the store QR.'),
  ).toBeVisible();
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const phone = await mobile.newPage();
  phone.on('pageerror', (error) => consoleErrors.push(error.message));
  await phone.goto(baseURL + '/connect?store=FM-DEMO-001&via=qr');
  await expect(phone.getByText(title, { exact: true })).toBeVisible();
  await shot(phone, 'portal-mobile');
  expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await phone.setViewportSize({ width: 320, height: 740 });
  expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.getByRole('button', { name: 'Hubungkan sekarang' }).click();
  await phone.getByLabel('Nomor ponsel').fill('22');
  await phone.getByRole('button', { name: 'Lanjutkan', exact: true }).click();
  await expect(phone.getByRole('alert').filter({ hasText: 'Masukkan 9–12 digit' })).toBeVisible();
  await phone.getByLabel('Nomor ponsel').fill('81200000001');
  await phone.getByRole('button', { name: 'Lanjutkan', exact: true }).click();
  await expect(phone.getByRole('alert').filter({ hasText: 'Setujui syarat' })).toBeVisible();
  await phone.getByRole('checkbox').nth(0).check();
  await phone.getByRole('checkbox').nth(1).check();
  await phone.getByRole('button', { name: 'Lanjutkan', exact: true }).click();
  await expect(phone.getByRole('heading', { name: 'Konten sponsor' })).toBeVisible();
  await expect(phone.getByRole('button', { name: 'Lanjutkan', exact: true })).toBeDisabled();
  const rushed = await phone.request.post('/api/journey', {
    data: { store: 'FM-DEMO-001', step: 'connect' },
  });
  expect(rushed.status()).toBe(409);
  await expect(phone.getByRole('button', { name: 'Lanjutkan', exact: true })).toBeEnabled({
    timeout: 12000,
  });
  await phone.getByRole('button', { name: 'Lanjutkan', exact: true }).click();
  await expect(phone.getByRole('heading', { name: 'Simulasi WiFi terhubung' })).toBeVisible();
  await phone.getByRole('button', { name: 'Main & Menang' }).click();
  await phone.getByRole('button', { name: 'Mulai permainan' }).click();
  await phone.getByRole('button', { name: 'Putar sekarang' }).click();
  await expect(phone.getByRole('heading', { name: 'Voucher kamu siap!' })).toBeVisible();
  await shot(phone, 'voucher-mobile');
  const code = (await phone.getByText(/^FM-[A-F0-9]{10}$/).textContent())!;
  const repeat = await phone.request.post('/api/journey', {
    data: { store: 'FM-DEMO-001', step: 'claim' },
  });
  expect((await repeat.json()).voucher.code).toBe(code);
  const stranger = await browser.newContext({ baseURL });
  await stranger.request.get('/api/portal?store=FM-DEMO-001');
  for (const action of [
    { step: 'open', via: 'QR code' },
    { step: 'consent', phone: '81200000001', terms: true, privacy: true, marketing: false },
    { step: 'impression' },
  ]) {
    expect(
      (await stranger.request.post('/api/journey', { data: { store: 'FM-DEMO-001', ...action } })).ok(),
    ).toBeTruthy();
  }
  await expect(page.getByText('Voucher claimed', { exact: true }).first()).toBeVisible({
    timeout: 15000,
  });
  await expect
    .poll(
      async () => (await (await page.request.get('/api/analytics?live=true')).json()).overview.claimed,
    )
    .toBe(1);
  const cashier = await page.context().newPage();
  await cashier.setViewportSize({ width: 1200, height: 900 });
  await cashier.goto('/redeem');
  await cashier.getByLabel('Voucher code').fill(code);
  await cashier.getByRole('button', { name: 'Validate voucher' }).click();
  await expect(cashier.getByRole('button', { name: 'Confirm redemption' })).toBeVisible();
  await shot(cashier, 'cashier-desktop');
  await cashier.getByRole('button', { name: 'Confirm redemption' }).click();
  const competing = cashier.request.post('/api/cashier', {
    data: { code, store: 'store-001', confirm: true },
  });
  await cashier.getByRole('dialog').getByRole('button', { name: 'Redeem voucher' }).click();
  const result = await competing;
  expect([200, 409]).toContain(result.status());
  await expect
    .poll(
      async () => (await (await page.request.get('/api/analytics?live=true')).json()).overview.redeemed,
    )
    .toBe(1);
  expect(
    (
      await cashier.request.post('/api/cashier', { data: { code, store: 'store-001', confirm: true } })
    ).status(),
  ).toBe(409);
  await expect(
    page.locator('.activity-list').getByText('Voucher redeemed', { exact: true }),
  ).toBeVisible({ timeout: 15000 });
  await shot(page, 'presentation-desktop');
  await expect
    .poll(
      async () =>
        (
          await stranger.request.post('/api/journey', {
            data: { store: 'FM-DEMO-001', step: 'connect' },
          })
        ).status(),
      { timeout: 10000, intervals: [400] },
    )
    .toBe(200);
  await expect(phone.getByText('Sudah ditukar', { exact: true })).toBeVisible({ timeout: 8000 });
  const duplicated = await stranger.request.post('/api/journey', {
    data: { store: 'FM-DEMO-001', step: 'game' },
  });
  expect(duplicated.status()).toBe(409);
  expect(consoleErrors).toEqual([]);
  await page.goto(campaignPath);
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await stranger.close();
  await mobile.close();
});

test('quiz answers and eligibility are evaluated by the server', async ({ request }) => {
  const api = async (step: string, extra: Record<string, unknown> = {}) =>
    request.post('/api/journey', { data: { step, store: 'FM-DEMO-005', ...extra } });
  await request.get('/api/portal?store=FM-DEMO-005');
  // Prefer the seeded quiz at FM-DEMO-005 by pausing the higher-priority pitch campaign.
  const staff = await request.post('/api/login', { data: admin });
  expect(staff.ok()).toBeTruthy();
  const workspace = await (await request.get('/api/workspace')).json();
  for (const c of workspace.campaigns.filter(
    (c: { name: string; game: string; status: string }) =>
      (c.name.startsWith('Pitch demo') || c.game === 'guess') && c.status === 'Active',
  )) {
    await request.post('/api/campaign-action', { data: { id: c.id, operation: 'pause' } });
  }
  expect((await api('open', { via: 'QR code' })).ok()).toBeTruthy();
  const consent = await (
    await api('consent', { phone: '81200000002', terms: true, privacy: true, marketing: false })
  ).json();
  expect(consent.campaign.game).toBe('quiz');
  expect(consent.campaign.questions[0]).not.toHaveProperty('correct');
  expect((await api('impression')).ok()).toBeTruthy();
  await expect
    .poll(async () => (await api('connect')).status(), { timeout: 12000, intervals: [1000] })
    .toBe(200);
  expect((await api('game')).ok()).toBeTruthy();
  expect((await api('claim')).status()).toBe(409);
  expect((await api('answer', { index: 1, answer: 0 })).status()).toBe(409);
  expect((await api('answer', { index: 0, answer: 0 })).ok()).toBeTruthy();
  expect((await api('answer', { index: 1, answer: 0 })).ok()).toBeTruthy();
  const result = await (await api('claim')).json();
  expect(result.session.result.score).toBe(2);
  expect(result.voucher.code).toMatch(/^FM-/);
});

test('MySQL password recovery consumes a token once and invalidates old sessions', async ({ page }) => {
  test.skip(
    process.env.PITCH_MYSQL !== '1',
    'Uses an isolated MySQL fixture to simulate the delivered reset link.',
  );
  const id = randomUUID();
  const email = 'recovery-' + id + '@familymart.demo';
  const formerPassword = 'Recovery-password-before-2026!';
  const newPassword = 'Recovery-password-after-2026!';
  const salt = id.replaceAll('-', '');
  const hash = salt + '.' + scryptSync(formerPassword, salt, 32).toString('hex');
  const token = id.replaceAll('-', '').repeat(2);
  const tokenHash = createHmac('sha256', 'isolated-automated-demo-session-signing-secret')
    .update('recovery:' + token)
    .digest('hex');
  const database = await createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });
  try {
    await database.execute(
      'INSERT INTO fm_staff (id,email,name,role,password_hash) VALUES (?,?,?,?,?)',
      [id, email, 'QA Recovery Viewer', 'Viewer', hash],
    );
    await database.execute('INSERT INTO fm_password_resets (token,staff_id,expires_at) VALUES (?,?,?)', [
      tokenHash,
      id,
      Date.now() + 900000,
    ]);
    const held = await page
      .context()
      .browser()!
      .newContext({ baseURL: new URL((await page.request.get('/login')).url()).origin });
    try {
      const credentials = { email, password: formerPassword, remember: true };
      expect((await held.request.post('/api/login', { data: credentials })).status()).toBe(200);
      expect((await held.request.get('/api/analytics')).status()).toBe(200);
      await page.goto('/reset-password?token=' + token);
      await page.getByLabel('New password', { exact: true }).fill(newPassword);
      await page.getByRole('button', { name: 'Update password', exact: true }).click();
      await expect(page.getByText('Password updated', { exact: true })).toBeVisible();
      expect((await held.request.get('/api/analytics')).status()).toBe(401);
      expect(
        (await page.request.post('/api/reset', { data: { token, password: newPassword } })).status(),
      ).toBe(400);
      expect(
        (
          await page.request.post('/api/login', { data: { ...credentials, password: newPassword } })
        ).status(),
      ).toBe(200);
    } finally {
      await held.close();
    }
  } finally {
    await database.execute('DELETE FROM fm_staff WHERE id=?', [id]);
    await database.end();
  }
});

test('product guessing, staff media upload, and invalid recovery tokens use the configured adapter', async ({
  request,
}) => {
  expect((await request.post('/api/login', { data: admin })).ok()).toBeTruthy();
  const asset = await request.post('/api/assets', {
    multipart: {
      name: 'QA sponsor banner',
      category: 'Welcome banner',
      file: {
        name: 'qa.png',
        mimeType: 'image/png',
        buffer: await readFile('public/creative/kopi-loka.png'),
      },
    },
  });
  expect(asset.status()).toBe(200);
  const saved = await asset.json();
  const media = await request.get(saved.url);
  expect(media.headers()['content-type']).toContain('image/png');
  expect((await media.body()).length).toBeGreaterThan(1000);
  const workspace = await (await request.get('/api/workspace')).json();
  const guess = workspace.campaigns.find((c: { game: string }) => c.game === 'guess');
  expect(
    (await request.post('/api/campaign-action', { data: { id: guess.id, operation: 'activate' } })).ok(),
  ).toBeTruthy();
  const store = 'FM-DEMO-008';
  const api = (step: string, extra: Record<string, unknown> = {}) =>
    request.post('/api/journey', { data: { step, store, ...extra } });
  await request.get('/api/portal?store=' + store);
  expect((await api('open', { via: 'QR code' })).ok()).toBeTruthy();
  const consent = await (
    await api('consent', { phone: '81200000003', terms: true, privacy: true, marketing: false })
  ).json();
  expect(consent.campaign.game).toBe('guess');
  expect(consent.campaign.questions[0].image).toBeTruthy();
  expect((await api('impression')).ok()).toBeTruthy();
  await expect
    .poll(async () => (await api('connect')).status(), { timeout: 12000, intervals: [1000] })
    .toBe(200);
  expect((await api('game')).ok()).toBeTruthy();
  for (let index = 0; index < consent.campaign.questions.length; index++) {
    expect((await api('answer', { index, answer: 2 })).ok()).toBeTruthy();
  }
  const result = await (await api('claim')).json();
  expect(result.session.result.score).toBe(0);
  expect(result.voucher).toBeNull();
  expect(
    (
      await request.post('/api/reset', {
        data: { token: 'a'.repeat(64), password: 'QA-invalid-token-password' },
      })
    ).status(),
  ).toBe(400);
});
