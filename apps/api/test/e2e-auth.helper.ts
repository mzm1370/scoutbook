import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { ManagedUser, RegisterableRole } from '@scoutbook/types';
import {
  SEED_ADMIN_EMAIL,
  SEED_ADMIN_PASSWORD,
} from '@api/users/users.service.js';

/** Stable e2e accounts — reuse across runs; do not stamp emails. */
export const E2E_USERS = {
  po: {
    email: 'po@scoutbook.test',
    password: 'password1',
    role: 'PO' as const,
  },
  developer: {
    email: 'dev@scoutbook.test',
    password: 'password1',
    role: 'DEVELOPER' as const,
  },
  syncDev: {
    email: 'dev-sync@scoutbook.test',
    password: 'password1',
    role: 'DEVELOPER' as const,
  },
  playwrightPo: {
    email: 'e2e.po@example.com',
    password: 'password12',
    role: 'PO' as const,
  },
} as const;

const KEEP_EMAILS = new Set<string>(
  [SEED_ADMIN_EMAIL, ...Object.values(E2E_USERS).map((u) => u.email)].map(
    (email) => email.toLowerCase(),
  ),
);

/** Test-domain leftovers — keep list filters fixed E2E accounts. */
const STALE_EMAIL_RE = /@(scoutbook\.test|example\.com)$/i;

export async function adminToken(
  app: INestApplication<App>,
): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD })
    .expect(200);
  return res.body.data.accessToken as string;
}

async function listAllUsers(
  app: INestApplication<App>,
  token: string,
): Promise<ManagedUser[]> {
  const items: ManagedUser[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await request(app.getHttpServer())
      .get(`/users?page=${page}&pageSize=100`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const data = res.body.data as {
      items: ManagedUser[];
      totalPages: number;
    };
    items.push(...data.items);
    totalPages = data.totalPages;
    page += 1;
  } while (page <= totalPages);
  return items;
}

/**
 * Delete leftover stamped test users (`*@scoutbook.test` / `*@example.com`)
 * that are not in the stable keep list. Keeps Admin + fixed E2E accounts.
 */
export async function purgeStaleTestUsers(
  app: INestApplication<App>,
): Promise<number> {
  const token = await adminToken(app);
  const users = await listAllUsers(app, token);
  const ids = users
    .filter(
      (u) =>
        STALE_EMAIL_RE.test(u.email) &&
        !KEEP_EMAILS.has(u.email.toLowerCase()),
    )
    .map((u) => u.id);

  if (ids.length === 0) return 0;

  let deleted = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const res = await request(app.getHttpServer())
      .post('/users/bulk-delete')
      .set('Authorization', `Bearer ${token}`)
      .send({ ids: chunk });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(
        `bulk-delete failed: ${res.status} ${JSON.stringify(res.body)}`,
      );
    }
    deleted += (res.body.data as { deleted: number }).deleted;
  }
  return deleted;
}

async function findUserByEmail(
  app: INestApplication<App>,
  token: string,
  email: string,
): Promise<ManagedUser | undefined> {
  const users = await listAllUsers(app, token);
  return users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

async function activateUser(
  app: INestApplication<App>,
  token: string,
  id: number,
): Promise<void> {
  await request(app.getHttpServer())
    .patch(`/users/${id}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'ACTIVE' })
    .expect(200);
}

async function tryLogin(
  app: INestApplication<App>,
  email: string,
  password: string,
): Promise<string | null> {
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ email, password });
  if (res.status === 200) {
    return res.body.data.accessToken as string;
  }
  return null;
}

/**
 * Reuse a fixed e2e user: login if possible, else activate / recreate once.
 * Prefer this over stamp emails so the user table does not grow every run.
 */
export async function ensureActiveLogin(
  app: INestApplication<App>,
  opts: { email: string; password: string; role: RegisterableRole },
): Promise<string> {
  const existingToken = await tryLogin(app, opts.email, opts.password);
  if (existingToken) return existingToken;

  const admin = await adminToken(app);
  let row = await findUserByEmail(app, admin, opts.email);

  if (row) {
    if (row.status !== 'ACTIVE') {
      await activateUser(app, admin, row.id);
      const afterActivate = await tryLogin(app, opts.email, opts.password);
      if (afterActivate) return afterActivate;
    }
    // Wrong password / broken row — recreate
    await request(app.getHttpServer())
      .delete(`/users/${row.id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(204);
    row = undefined;
  }

  await request(app.getHttpServer())
    .post('/auth/register')
    .send(opts)
    .expect(201);

  row = await findUserByEmail(app, admin, opts.email);
  if (!row) {
    throw new Error(`Registered user not found: ${opts.email}`);
  }
  await activateUser(app, admin, row.id);

  const token = await tryLogin(app, opts.email, opts.password);
  if (!token) {
    throw new Error(`Login failed after ensure for ${opts.email}`);
  }
  return token;
}

/** @deprecated Prefer ensureActiveLogin — kept as alias for older call sites. */
export async function registerActivateAndLogin(
  app: INestApplication<App>,
  opts: { email: string; password: string; role: RegisterableRole },
): Promise<string> {
  return ensureActiveLogin(app, opts);
}
