import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '@api/app.module.js';
import {
  adminToken,
  E2E_USERS,
  ensureActiveLogin,
  purgeStaleTestUsers,
} from './e2e-auth.helper.js';

describe('AccessController (e2e RFC 0047)', () => {
  let app: INestApplication<App>;
  let admin: string;
  let developer: string;

  const ENCRYPTION_KEY =
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  beforeAll(async () => {
    process.env.DOCS_SYNC_ENCRYPTION_KEY = ENCRYPTION_KEY;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    await purgeStaleTestUsers(app);
    admin = await adminToken(app);
    developer = await ensureActiveLogin(app, E2E_USERS.developer);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns System-only menus for ADMIN', async () => {
    const res = await request(app.getHttpServer())
      .get('/access/menus')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(res.body.data.menus).toEqual(['users', 'settings', 'access']);
  });

  it('developer can read menus but not matrix', async () => {
    const menus = await request(app.getHttpServer())
      .get('/access/menus')
      .set('Authorization', `Bearer ${developer}`)
      .expect(200);
    expect(menus.body.data.menus).toContain('home');
    expect(menus.body.data.menus).not.toContain('users');

    await request(app.getHttpServer())
      .get('/access/matrix')
      .set('Authorization', `Bearer ${developer}`)
      .expect(403);

    await request(app.getHttpServer())
      .put('/access/matrix')
      .set('Authorization', `Bearer ${developer}`)
      .send({ matrix: {} })
      .expect(403);
  });

  it('ADMIN can get and put menu + feature matrices', async () => {
    const got = await request(app.getHttpServer())
      .get('/access/matrix')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(got.body.data.roles).toContain('QA');
    expect(got.body.data.matrix.PO['features.new']).toBe(true);
    expect(got.body.data.abilityMatrix.PO['create.Feature']).toBe(true);

    const matrix = structuredClone(got.body.data.matrix);
    const abilityMatrix = structuredClone(got.body.data.abilityMatrix);
    matrix.DEVELOPER.board = false;
    abilityMatrix.DEVELOPER['manage.Raci'] = true;

    const put = await request(app.getHttpServer())
      .put('/access/matrix')
      .set('Authorization', `Bearer ${admin}`)
      .send({ matrix, abilityMatrix })
      .expect(200);
    expect(put.body.data.matrix.DEVELOPER.board).toBe(false);
    expect(put.body.data.abilityMatrix.DEVELOPER['manage.Raci']).toBe(true);

    // restore
    matrix.DEVELOPER.board = true;
    abilityMatrix.DEVELOPER['manage.Raci'] = false;
    await request(app.getHttpServer())
      .put('/access/matrix')
      .set('Authorization', `Bearer ${admin}`)
      .send({ matrix, abilityMatrix })
      .expect(200);
  });

  it('ADMIN can get project matrix; developer cannot', async () => {
    await request(app.getHttpServer())
      .get('/access/projects')
      .set('Authorization', `Bearer ${developer}`)
      .expect(403);

    const got = await request(app.getHttpServer())
      .get('/access/projects')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(got.body.data.projects).toBeDefined();
    expect(got.body.data.matrix).toBeDefined();
  });
});

