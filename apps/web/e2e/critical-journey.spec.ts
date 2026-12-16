import { expect, test, type APIRequestContext } from '@playwright/test';

/** Stable Playwright PO — reuse; do not stamp email each run. */
const E2E_PO = {
  email: 'e2e.po@example.com',
  password: 'password12',
} as const;

const ADMIN = {
  email: 'admin@scoutbook.local',
  password: 'admin123',
} as const;

const KEEP_EMAILS = new Set([
  ADMIN.email.toLowerCase(),
  E2E_PO.email.toLowerCase(),
  'po@scoutbook.test',
  'dev@scoutbook.test',
  'dev-sync@scoutbook.test',
]);

/** Test-domain leftovers — keep list filters fixed e2e accounts. */
const STALE_EMAIL_RE = /@(scoutbook\.test|example\.com)$/i;

async function adminAccessToken(request: APIRequestContext): Promise<string> {
  const adminLogin = await request.post('/api/auth/login', {
    data: ADMIN,
  });
  expect(adminLogin.ok()).toBeTruthy();
  const adminBody = (await adminLogin.json()) as {
    data: { accessToken: string };
  };
  return adminBody.data.accessToken;
}

async function listAllUsers(
  request: APIRequestContext,
  adminToken: string,
): Promise<Array<{ id: number; email: string; status: string }>> {
  const items: Array<{ id: number; email: string; status: string }> = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await request.get(`/api/users?page=${page}&pageSize=100`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(res.ok()).toBeTruthy();
    const body = (await res.json()) as {
      data: {
        items: Array<{ id: number; email: string; status: string }>;
        totalPages: number;
      };
    };
    items.push(...body.data.items);
    totalPages = body.data.totalPages;
    page += 1;
  } while (page <= totalPages);
  return items;
}

async function purgeStaleTestUsers(request: APIRequestContext): Promise<void> {
  const adminToken = await adminAccessToken(request);
  const users = await listAllUsers(request, adminToken);
  const ids = users
    .filter(
      (u) =>
        STALE_EMAIL_RE.test(u.email) &&
        !KEEP_EMAILS.has(u.email.toLowerCase()),
    )
    .map((u) => u.id);
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const res = await request.post('/api/users/bulk-delete', {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { ids: chunk },
    });
    expect(res.ok()).toBeTruthy();
  }
}

/** Login if possible; otherwise register once, activate, ready for UI login. */
async function ensurePlaywrightPo(request: APIRequestContext): Promise<void> {
  const login = await request.post('/api/auth/login', { data: E2E_PO });
  if (login.ok()) return;

  const adminToken = await adminAccessToken(request);
  const users = await listAllUsers(request, adminToken);
  let row = users.find(
    (u) => u.email.toLowerCase() === E2E_PO.email.toLowerCase(),
  );

  if (row) {
    if (row.status !== 'ACTIVE') {
      const activate = await request.patch(`/api/users/${row.id}/status`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: { status: 'ACTIVE' },
      });
      expect(activate.ok()).toBeTruthy();
      const again = await request.post('/api/auth/login', { data: E2E_PO });
      if (again.ok()) return;
    }
    const del = await request.delete(`/api/users/${row.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(del.ok()).toBeTruthy();
    row = undefined;
  }

  const register = await request.post('/api/auth/register', {
    data: { ...E2E_PO, role: 'PO' },
  });
  expect(register.ok()).toBeTruthy();

  const after = await listAllUsers(request, adminToken);
  row = after.find(
    (u) => u.email.toLowerCase() === E2E_PO.email.toLowerCase(),
  );
  expect(row).toBeTruthy();
  const activate = await request.patch(`/api/users/${row!.id}/status`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { status: 'ACTIVE' },
  });
  expect(activate.ok()).toBeTruthy();
}

test.describe('critical journey', () => {
  test('admin project → activate PO → create feature → board advance', async ({
    page,
    request,
  }) => {
    const stamp = Date.now();
    const title = `E2E board ${stamp}`;

    await purgeStaleTestUsers(request);
    await ensurePlaywrightPo(request);

    // Seed admin (API OnModuleInit) creates Settings projects.
    await page.goto('/login');
    await page.getByLabel('Email').fill(ADMIN.email);
    await page.getByLabel('Password').fill(ADMIN.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Add project' }).click();
    await page.getByLabel('Name').fill(`E2E ${stamp}`);
    await page.getByLabel('Repository').fill('https://github.com/acme/e2e');
    await page.getByLabel(/Fine-grained PAT/).fill('ghp_e2e_token_xxxx');
    await page.getByRole('button', { name: 'Create project' }).click();
    await expect(page.getByText(`E2E ${stamp}`).first()).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('button', { name: 'Sign out' }).click();

    await page.goto('/login');
    await page.getByLabel('Email').fill(E2E_PO.email);
    await page.getByLabel('Password').fill(E2E_PO.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/features/new');
    await expect(
      page.getByRole('heading', { name: 'New Feature' }),
    ).toBeVisible();
    await page.getByLabel('Title').fill(title);
    await page
      .getByLabel('Problem')
      .fill('Browser E2E needs a real Feature on the board.');
    await page.getByRole('button', { name: 'Create Feature' }).click();
    await expect(page).toHaveURL(/\/features\/\d+/);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();

    await page.goto('/board');
    await expect(page.getByRole('heading', { name: 'Board' })).toBeVisible();
    const idea = page.getByRole('region', { name: 'Idea', exact: true });
    const card = idea.getByRole('article').filter({ hasText: title });
    await expect(card.getByRole('link', { name: title })).toBeVisible();

    await card.getByRole('button', { name: 'Advance to Scouting' }).click();

    const scouting = page.getByRole('region', { name: 'Scouting', exact: true });
    await expect(
      scouting.getByRole('article').filter({ hasText: title }),
    ).toBeVisible();
    await expect(
      idea.getByRole('article').filter({ hasText: title }),
    ).toHaveCount(0);
  });
});
