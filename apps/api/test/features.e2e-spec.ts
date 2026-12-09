import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '@api/app.module.js';

describe('FeaturesController (e2e)', () => {
  let app: INestApplication<App>;
  let poToken: string;
  let developerToken: string;
  let projectId: number;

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

    const stamp = Date.now();
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: `po-${stamp}@scoutbook.test`,
        password: 'password1',
        role: 'PO',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: `dev-${stamp}@scoutbook.test`,
        password: 'password1',
        role: 'DEVELOPER',
      })
      .expect(201);

    const poLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: `po-${stamp}@scoutbook.test`, password: 'password1' })
      .expect(200);
    poToken = poLogin.body.data.accessToken as string;

    const devLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: `dev-${stamp}@scoutbook.test`,
        password: 'password1',
      })
      .expect(200);
    developerToken = devLogin.body.data.accessToken as string;

    const projectRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        name: 'E2E Default',
        repoUrl: 'https://github.com/acme/e2e',
        authMode: 'PAT',
        token: 'ghp_e2e_token_xxxx',
      })
      .expect(201);
    projectId = projectRes.body.data.id as number;
  });

  afterAll(async () => {
    await app.close();
  });



  async function putTestPlanNotNeeded(featureId: number) {
    await request(app.getHttpServer())
      .put(`/features/${featureId}/test-plan`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'NOT_NEEDED',
        unitPlanned: false,
        integrationPlanned: false,
        e2ePlanned: false,
        summary: '',
      })
      .expect(200);
  }

  async function putTestPlanReady(featureId: number) {
    await request(app.getHttpServer())
      .put(`/features/${featureId}/test-plan`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'READY',
        unitPlanned: true,
        integrationPlanned: true,
        e2ePlanned: false,
        summary: 'Unit + API coverage planned',
      })
      .expect(200);
  }

  async function putUxNotNeeded(featureId: number) {
    await request(app.getHttpServer())
      .put(`/features/${featureId}/ux-design`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'NOT_NEEDED',
        happyPathCovered: false,
        emptyStateCovered: false,
        loadingStateCovered: false,
        errorStateCovered: false,
        summary: '',
      })
      .expect(200);
  }

  async function putUxReady(featureId: number) {
    await request(app.getHttpServer())
      .put(`/features/${featureId}/ux-design`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'READY',
        happyPathCovered: true,
        emptyStateCovered: true,
        loadingStateCovered: true,
        errorStateCovered: true,
        summary: 'All four UI states covered',
      })
      .expect(200);
  }

  it('rejects unauthenticated list with error envelope', async () => {
    const res = await request(app.getHttpServer()).get('/features').expect(401);
    expect(res.body).toMatchObject({
      success: false,
      error: expect.objectContaining({
        statusCode: 401,
        code: 'UNAUTHORIZED',
        path: '/features',
      }),
    });
    expect(typeof res.body.error.message).toBe('string');
    expect(res.body.error.timestamp).toBeTruthy();
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('rejects non-PO create', async () => {
    await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        projectId,
        title: 'Should fail',
        problem: 'Developers cannot create features',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(403);
  });

  it('PO creates, lists, and fetches a feature', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'GitHub Docs Sync',
        problem: 'Decisions never land in the target repo docs/ folder.',
        riskTier: 'P2',
        processTrack: 'RFC',
      })
      .expect(201);

    expect(created.body).toMatchObject({
      success: true,
      data: {
        title: 'GitHub Docs Sync',
        riskTier: 'P2',
        processTrack: 'RFC',
        currentStage: 'IDEA',
      },
    });
    expect(created.body.data.id).toBeTypeOf('number');
    expect(created.body.meta.path).toBeTruthy();

    const list = await request(app.getHttpServer())
      .get('/features')
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);

    expect(
      list.body.data.some(
        (f: { id: number }) => f.id === created.body.data.id,
      ),
    ).toBe(true);

    const detail = await request(app.getHttpServer())
      .get(`/features/${created.body.data.id}`)
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);

    expect(detail.body.data.id).toBe(created.body.data.id);
  });

  it('returns 404 for missing feature', async () => {
    const res = await request(app.getHttpServer())
      .get('/features/999999')
      .set('Authorization', `Bearer ${poToken}`)
      .expect(404);

    expect(res.body).toMatchObject({
      success: false,
      error: expect.objectContaining({ code: 'NOT_FOUND' }),
    });
  });

  it('developer can add, list, and patch scouting rows', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Scouting feature',
        problem: 'Need written ambiguity rows on the feature.',
        riskTier: 'P2',
        processTrack: 'RFC',
      })
      .expect(201);

    const featureId = created.body.data.id as number;

    const readyRejected = await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        question: 'Who approves?',
        currentState: 'unclear',
        expected: 'PO decides',
        status: 'READY',
        decision: '',
      })
      .expect(400);
    expect(readyRejected.body.success).toBe(false);

    const added = await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        question: 'Who approves?',
        currentState: 'unclear',
        expected: 'PO decides',
      })
      .expect(201);

    expect(added.body.data).toMatchObject({
      featureId,
      status: 'INVESTIGATING',
      decision: '',
    });

    const listed = await request(app.getHttpServer())
      .get(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);

    expect(listed.body.data).toHaveLength(1);

    const patched = await request(app.getHttpServer())
      .patch(`/features/${featureId}/scouting/${added.body.data.id}`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'READY',
        decision: 'PO approves ambiguities',
      })
      .expect(200);

    expect(patched.body.data).toMatchObject({
      status: 'READY',
      decision: 'PO approves ambiguities',
    });
  });

  it('PO advances stages one step; skip and open scouting are rejected', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Stage pipeline',
        problem: 'Need controlled stage advancement with scouting gate.',
        riskTier: 'P2',
        processTrack: 'RFC',
      })
      .expect(201);

    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(400);

    const toScouting = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);
    expect(toScouting.body.data.currentStage).toBe('SCOUTING');

    await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        question: 'Open ambiguity?',
        currentState: 'unknown',
        expected: 'decided',
        status: 'DECISION_REQUIRED',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(400);

    const rows = await request(app.getHttpServer())
      .get(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);

    const entryId = rows.body.data[0].id as number;
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/scouting/${entryId}`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'READY',
        decision: 'Resolved by PO',
      })
      .expect(200);

    const toRfc = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(200);
    expect(toRfc.body.data.currentStage).toBe('RFC');
  });

  it('records stage history on create and advance', async () => {
    const me = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    const poId = me.body.data.id as number;

    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Stage history feature',
        problem: 'Need an audit trail of stage moves',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    const afterCreate = await request(app.getHttpServer())
      .get(`/features/${featureId}/stage-history`)
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);

    expect(afterCreate.body.data).toEqual([
      expect.objectContaining({
        featureId,
        fromStage: null,
        toStage: 'IDEA',
        changedByUserId: poId,
      }),
    ]);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);

    const afterAdvance = await request(app.getHttpServer())
      .get(`/features/${featureId}/stage-history`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);

    expect(afterAdvance.body.data).toHaveLength(2);
    expect(afterAdvance.body.data[1]).toMatchObject({
      featureId,
      fromStage: 'IDEA',
      toStage: 'SCOUTING',
      changedByUserId: poId,
    });

    await request(app.getHttpServer())
      .get(`/features/${featureId}/stage-history`)
      .expect(401);

    await request(app.getHttpServer())
      .get('/features/999999/stage-history')
      .set('Authorization', `Bearer ${poToken}`)
      .expect(404);
  });



  it('test plan upsert and gates RACI → IMPLEMENTATION (RFC 0029)', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Test plan feature',
        problem: 'Need unit integration e2e plan before Implementation',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    for (const stage of ['SCOUTING', 'RFC'] as const) {
      await request(app.getHttpServer())
        .patch(`/features/${featureId}/stage`)
        .set('Authorization', `Bearer ${poToken}`)
        .send({ stage })
        .expect(200);
    }
    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'NOT_NEEDED',
        changesSharedApi: false,
        newArchitecture: false,
        multiAppImpact: false,
        summary: '',
      })
      .expect(200);
    await putUxNotNeeded(featureId);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(200);

    const seeded = await request(app.getHttpServer())
      .post(`/features/${featureId}/raci/seed`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    const completeRows = (
      seeded.body.data as Array<{
        stepName: string;
        poValue: string;
        pmValue: string;
        developerValue: string;
        qaValue: string;
        designerValue: string;
        techLeadValue: string;
        sortOrder: number;
      }>
    ).map((row) => ({
      stepName: row.stepName,
      poValue: row.poValue === 'R' || row.poValue === 'A' ? row.poValue : 'A',
      pmValue: row.pmValue,
      developerValue:
        row.developerValue === 'R' || row.developerValue === 'A'
          ? row.developerValue
          : 'R',
      qaValue: row.qaValue,
      designerValue: row.designerValue,
      techLeadValue: row.techLeadValue,
      sortOrder: row.sortOrder,
    }));
    await request(app.getHttpServer())
      .put(`/features/${featureId}/raci`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ rows: completeRows })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/features/${featureId}/test-plan`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'IMPLEMENTATION' })
      .expect(400);

    const saved = await request(app.getHttpServer())
      .put(`/features/${featureId}/test-plan`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'READY',
        unitPlanned: true,
        integrationPlanned: false,
        e2ePlanned: true,
        summary: 'Unit for forms; E2E login journey',
      })
      .expect(200);
    expect(saved.body.data.status).toBe('READY');

    const toImpl = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'IMPLEMENTATION' })
      .expect(200);
    expect(toImpl.body.data.currentStage).toBe('IMPLEMENTATION');
  });

  it('UX design upsert and gates RFC → RACI (RFC 0028)', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'UX design feature',
        problem: 'Need happy empty loading error captured before RACI',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'NOT_NEEDED',
        changesSharedApi: false,
        newArchitecture: false,
        multiAppImpact: false,
        summary: '',
      })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/features/${featureId}/ux-design`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(400);

    const saved = await request(app.getHttpServer())
      .put(`/features/${featureId}/ux-design`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'READY',
        happyPathCovered: true,
        emptyStateCovered: true,
        loadingStateCovered: true,
        errorStateCovered: true,
        summary: 'All four UI states in ui-kit',
        mockupPath: 'docs/features/ux.md',
      })
      .expect(200);
    expect(saved.body.data.status).toBe('READY');

    const got = await request(app.getHttpServer())
      .get(`/features/${featureId}/ux-design`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(got.body.data.happyPathCovered).toBe(true);

    const toRaci = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(200);
    expect(toRaci.body.data.currentStage).toBe('RACI');
  });

  it('RFC check upsert and gates RFC → RACI', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'RFC check feature',
        problem: 'Need written RFC yes/no decision on the feature.',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);

    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(400);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'ACCEPTED',
        changesSharedApi: true,
        newArchitecture: false,
        multiAppImpact: false,
        summary: 'Shared API change',
      })
      .expect(403);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'NOT_NEEDED',
        changesSharedApi: false,
        newArchitecture: false,
        multiAppImpact: false,
        summary: '',
      })
      .expect(200);

    const got = await request(app.getHttpServer())
      .get(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(got.body.data.status).toBe('NOT_NEEDED');

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(400);

    await putUxNotNeeded(featureId);

    const toRaci = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(200);
    expect(toRaci.body.data.currentStage).toBe('RACI');
  });

  it('RFC document upsert and gates ACCEPTED check with Accepted doc', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'RFC document feature',
        problem: 'Need structured design body when RFC is required',
        riskTier: 'P2',
        processTrack: 'RFC',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'ACCEPTED',
        summary: 'Design summary here',
        motivation: 'Why we need it',
        detailedDesign: 'How it works',
      })
      .expect(403);

    const draft = await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'DRAFT',
        summary: 'WIP design',
      })
      .expect(200);
    expect(draft.body.data.status).toBe('DRAFT');

    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'ACCEPTED',
        changesSharedApi: true,
        newArchitecture: false,
        multiAppImpact: false,
        summary: 'Needs a written RFC',
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(400);

    const accepted = await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'ACCEPTED',
        summary: 'Bulk assign design',
        motivation: 'ACL and audit unclear',
        detailedDesign: 'New endpoint with dry-run flag',
        alternatives: 'Loop existing assign',
        drawbacks: 'More API surface',
      })
      .expect(200);
    expect(accepted.body.data.status).toBe('ACCEPTED');

    const gotDoc = await request(app.getHttpServer())
      .get(`/features/${featureId}/rfc`)
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);
    expect(gotDoc.body.data.summary).toBe('Bulk assign design');

    await putUxReady(featureId);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(200);
  });

  it('seeds RACI, gates IMPLEMENTATION, then advances when complete', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'RACI Matrix',
        problem: 'Need ownership before build',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'NOT_NEEDED',
        changesSharedApi: false,
        newArchitecture: false,
        multiAppImpact: false,
        summary: '',
      })
      .expect(200);

    await putUxNotNeeded(featureId);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(200);

    const empty = await request(app.getHttpServer())
      .get(`/features/${featureId}/raci`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(empty.body.data).toEqual([]);

    const seeded = await request(app.getHttpServer())
      .post(`/features/${featureId}/raci/seed`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(seeded.body.data.length).toBeGreaterThanOrEqual(6);

    await request(app.getHttpServer())
      .post(`/features/${featureId}/raci/seed`)
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/raci`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        rows: [
          {
            stepName: 'Implement it',
            poValue: 'I',
            pmValue: 'I',
            developerValue: 'R',
            qaValue: 'I',
            designerValue: 'C',
            techLeadValue: 'C',
            sortOrder: 0,
          },
        ],
      })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'IMPLEMENTATION' })
      .expect(400);

    const completeRows = (
      seeded.body.data as Array<{
        stepName: string;
        poValue: string;
        pmValue: string;
        developerValue: string;
        qaValue: string;
        designerValue: string;
        techLeadValue: string;
        sortOrder: number;
      }>
    ).map((row) => ({
      stepName: row.stepName,
      poValue: row.poValue === 'R' || row.poValue === 'A' ? row.poValue : 'A',
      pmValue: row.pmValue,
      developerValue:
        row.developerValue === 'R' || row.developerValue === 'A'
          ? row.developerValue
          : 'R',
      qaValue: row.qaValue,
      designerValue: row.designerValue,
      techLeadValue: row.techLeadValue,
      sortOrder: row.sortOrder,
    }));

    await request(app.getHttpServer())
      .put(`/features/${featureId}/raci`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ rows: completeRows })
      .expect(200);

    await putTestPlanNotNeeded(featureId);

    const toImpl = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'IMPLEMENTATION' })
      .expect(200);
    expect(toImpl.body.data.currentStage).toBe('IMPLEMENTATION');
  });

  it('gates IMPLEMENTATION → TESTING on ready implementation log', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Impl Log Feature',
        problem: 'Need written build notes before Testing',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(200);
    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'NOT_NEEDED',
        changesSharedApi: false,
        newArchitecture: false,
        multiAppImpact: false,
        summary: '',
      })
      .expect(200);
    await putUxNotNeeded(featureId);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(200);

    const seeded = await request(app.getHttpServer())
      .post(`/features/${featureId}/raci/seed`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    const completeRows = (
      seeded.body.data as Array<{
        stepName: string;
        poValue: string;
        pmValue: string;
        developerValue: string;
        qaValue: string;
        designerValue: string;
        techLeadValue: string;
        sortOrder: number;
      }>
    ).map((row) => ({
      stepName: row.stepName,
      poValue: row.poValue === 'R' || row.poValue === 'A' ? row.poValue : 'A',
      pmValue: row.pmValue,
      developerValue:
        row.developerValue === 'R' || row.developerValue === 'A'
          ? row.developerValue
          : 'R',
      qaValue: row.qaValue,
      designerValue: row.designerValue,
      techLeadValue: row.techLeadValue,
      sortOrder: row.sortOrder,
    }));
    await request(app.getHttpServer())
      .put(`/features/${featureId}/raci`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ rows: completeRows })
      .expect(200);
    await putTestPlanNotNeeded(featureId);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'IMPLEMENTATION' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'TESTING' })
      .expect(400);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/implementation-log`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'IN_PROGRESS',
        summary: 'Started',
        branchOrPr: 'feat/impl-log',
        notes: '',
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'TESTING' })
      .expect(400);

    const ready = await request(app.getHttpServer())
      .put(`/features/${featureId}/implementation-log`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'READY_FOR_TEST',
        summary: 'Reminder API + unit tests',
        branchOrPr: 'feat/impl-log',
        notes: 'Cron later',
      })
      .expect(200);
    expect(ready.body.data.status).toBe('READY_FOR_TEST');

    const got = await request(app.getHttpServer())
      .get(`/features/${featureId}/implementation-log`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(got.body.data.summary).toBe('Reminder API + unit tests');

    const toTesting = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'TESTING' })
      .expect(200);
    expect(toTesting.body.data.currentStage).toBe('TESTING');
  });

  it('gates TESTING → REVIEW on passed testing checklist', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Testing Checklist Feature',
        problem: 'Need proof before Review',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(200);
    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'NOT_NEEDED',
        changesSharedApi: false,
        newArchitecture: false,
        multiAppImpact: false,
        summary: '',
      })
      .expect(200);
    await putUxNotNeeded(featureId);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(200);

    const seeded = await request(app.getHttpServer())
      .post(`/features/${featureId}/raci/seed`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    const completeRows = (
      seeded.body.data as Array<{
        stepName: string;
        poValue: string;
        pmValue: string;
        developerValue: string;
        qaValue: string;
        designerValue: string;
        techLeadValue: string;
        sortOrder: number;
      }>
    ).map((row) => ({
      stepName: row.stepName,
      poValue: row.poValue === 'R' || row.poValue === 'A' ? row.poValue : 'A',
      pmValue: row.pmValue,
      developerValue:
        row.developerValue === 'R' || row.developerValue === 'A'
          ? row.developerValue
          : 'R',
      qaValue: row.qaValue,
      designerValue: row.designerValue,
      techLeadValue: row.techLeadValue,
      sortOrder: row.sortOrder,
    }));
    await request(app.getHttpServer())
      .put(`/features/${featureId}/raci`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ rows: completeRows })
      .expect(200);
    await putTestPlanNotNeeded(featureId);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'IMPLEMENTATION' })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/implementation-log`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'READY_FOR_TEST',
        summary: 'Built for testing gate',
        branchOrPr: '',
        notes: '',
      })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'TESTING' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'REVIEW' })
      .expect(400);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/testing-checklist`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'IN_PROGRESS',
        unitOrIntegrationPassed: true,
        acceptanceValidated: false,
        noOpenDecisionRequired: true,
        summary: 'Partial',
        notes: '',
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'REVIEW' })
      .expect(400);

    const passed = await request(app.getHttpServer())
      .put(`/features/${featureId}/testing-checklist`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'PASSED',
        unitOrIntegrationPassed: true,
        acceptanceValidated: true,
        noOpenDecisionRequired: true,
        summary: 'Unit + QA acceptance passed',
        notes: 'Happy path only',
      })
      .expect(200);
    expect(passed.body.data.status).toBe('PASSED');

    const got = await request(app.getHttpServer())
      .get(`/features/${featureId}/testing-checklist`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(got.body.data.acceptanceValidated).toBe(true);

    const toReview = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'REVIEW' })
      .expect(200);
    expect(toReview.body.data.currentStage).toBe('REVIEW');
  });

  it('gates REVIEW → RELEASE on approved review checklist', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Review Checklist Feature',
        problem: 'Need DoD before Release',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'SCOUTING' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RFC' })
      .expect(200);
    await request(app.getHttpServer())
      .put(`/features/${featureId}/rfc-check`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'NOT_NEEDED',
        changesSharedApi: false,
        newArchitecture: false,
        multiAppImpact: false,
        summary: '',
      })
      .expect(200);
    await putUxNotNeeded(featureId);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RACI' })
      .expect(200);

    const seeded = await request(app.getHttpServer())
      .post(`/features/${featureId}/raci/seed`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    const completeRows = (
      seeded.body.data as Array<{
        stepName: string;
        poValue: string;
        pmValue: string;
        developerValue: string;
        qaValue: string;
        designerValue: string;
        techLeadValue: string;
        sortOrder: number;
      }>
    ).map((row) => ({
      stepName: row.stepName,
      poValue: row.poValue === 'R' || row.poValue === 'A' ? row.poValue : 'A',
      pmValue: row.pmValue,
      developerValue:
        row.developerValue === 'R' || row.developerValue === 'A'
          ? row.developerValue
          : 'R',
      qaValue: row.qaValue,
      designerValue: row.designerValue,
      techLeadValue: row.techLeadValue,
      sortOrder: row.sortOrder,
    }));
    await request(app.getHttpServer())
      .put(`/features/${featureId}/raci`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ rows: completeRows })
      .expect(200);
    await putTestPlanNotNeeded(featureId);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'IMPLEMENTATION' })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/implementation-log`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'READY_FOR_TEST',
        summary: 'Built for review gate',
        branchOrPr: '',
        notes: '',
      })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'TESTING' })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/testing-checklist`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'PASSED',
        unitOrIntegrationPassed: true,
        acceptanceValidated: true,
        noOpenDecisionRequired: true,
        summary: 'Tests passed for review gate',
        notes: '',
      })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'REVIEW' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RELEASE' })
      .expect(400);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/review-checklist`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'IN_PROGRESS',
        acceptanceCriteriaMet: true,
        noOpenDecisionRequired: true,
        rfcResolved: true,
        testingEvidenceReviewed: false,
        docsUpdatedIfNeeded: true,
        summary: 'Still reviewing',
        notes: '',
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RELEASE' })
      .expect(400);

    const approved = await request(app.getHttpServer())
      .put(`/features/${featureId}/review-checklist`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'APPROVED',
        acceptanceCriteriaMet: true,
        noOpenDecisionRequired: true,
        rfcResolved: true,
        testingEvidenceReviewed: true,
        docsUpdatedIfNeeded: true,
        summary: 'DoD approved for release',
        notes: '',
      })
      .expect(200);
    expect(approved.body.data.status).toBe('APPROVED');

    const got = await request(app.getHttpServer())
      .get(`/features/${featureId}/review-checklist`)
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);
    expect(got.body.data.testingEvidenceReviewed).toBe(true);

    const toRelease = await request(app.getHttpServer())
      .patch(`/features/${featureId}/stage`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ stage: 'RELEASE' })
      .expect(200);
    expect(toRelease.body.data.currentStage).toBe('RELEASE');
  });

  it('release log and bug triage on a feature', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Release capture feature',
        problem: 'Need in-app ship notes and bug classify',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .put(`/features/${featureId}/release-log`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'OBSERVING',
        summary: 'Watching without watch flag',
        watchStarted: false,
        notes: '',
      })
      .expect(400);

    const shipped = await request(app.getHttpServer())
      .put(`/features/${featureId}/release-log`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        status: 'SHIPPED',
        summary: 'Shipped to staging',
        watchStarted: false,
        notes: '',
      })
      .expect(200);
    expect(shipped.body.data.status).toBe('SHIPPED');

    const observing = await request(app.getHttpServer())
      .put(`/features/${featureId}/release-log`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'OBSERVING',
        summary: 'Watching error rates',
        watchStarted: true,
        notes: '',
      })
      .expect(200);
    expect(observing.body.data.watchStarted).toBe(true);

    const gotLog = await request(app.getHttpServer())
      .get(`/features/${featureId}/release-log`)
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);
    expect(gotLog.body.data.summary).toBe('Watching error rates');

    const bug = await request(app.getHttpServer())
      .post(`/features/${featureId}/bugs`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        whatHappened: 'Export button no-ops',
        expected: 'Downloads CSV',
        reproduce: '1. Open release 2. Click Export',
        bugType: 'SCOUTING_GAP',
        riskTier: 'P2',
      })
      .expect(201);
    expect(bug.body.data.bugType).toBe('SCOUTING_GAP');
    expect(bug.body.data.status).toBe('OPEN');
    const bugId = bug.body.data.id as number;

    const patched = await request(app.getHttpServer())
      .patch(`/features/${featureId}/bugs/${bugId}`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ status: 'ESCALATED_TO_PO' })
      .expect(200);
    expect(patched.body.data.status).toBe('ESCALATED_TO_PO');

    const list = await request(app.getHttpServer())
      .get(`/features/${featureId}/bugs`)
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);
    expect(list.body.data).toHaveLength(1);
  });

  it('test health upsert after release (RFC 0030)', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Test health feature',
        problem: 'Need failure flaky duration notes after ship',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .get(`/features/${featureId}/test-health`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .put(`/features/${featureId}/test-health`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'HEALTHY',
        failureRateChecked: true,
        flakyChecked: true,
        durationChecked: false,
        summary: 'Missing duration',
      })
      .expect(400);

    const saved = await request(app.getHttpServer())
      .put(`/features/${featureId}/test-health`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        status: 'HEALTHY',
        failureRateChecked: true,
        flakyChecked: true,
        durationChecked: true,
        failureRatePct: 1,
        flakyCount: 0,
        durationMinutes: 9,
        summary: 'CI stable after ship',
      })
      .expect(200);
    expect(saved.body.data.status).toBe('HEALTHY');
    expect(saved.body.data.failureRatePct).toBe(1);

    const got = await request(app.getHttpServer())
      .get(`/features/${featureId}/test-health`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(got.body.data.durationMinutes).toBe(9);
  });

  it('seeds scouting checklist template without overwriting', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Checklist seed feature',
        problem: 'Need standard scouting prompts without inventing them',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    const first = await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting/seed`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({})
      .expect(200);
    expect(first.body.data.seeded).toBe(true);
    expect(first.body.data.added).toBe(8);
    expect(first.body.data.rows).toHaveLength(8);

    const second = await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting/seed`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({})
      .expect(200);
    expect(second.body.data.seeded).toBe(false);
    expect(second.body.data.added).toBe(0);
    expect(second.body.data.rows).toHaveLength(8);
  });

  it('lists decision-needed scouting rows across features', async () => {
    const empty = await request(app.getHttpServer())
      .get('/decisions-needed')
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);
    expect(Array.isArray(empty.body.data)).toBe(true);

    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Inbox feature',
        problem: 'Need a Decision Required row for inbox',
        riskTier: 'P2',
        processTrack: 'RFC',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        question: 'Ship without RFC?',
        currentState: 'unclear',
        expected: 'PO decides',
        status: 'DECISION_REQUIRED',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        question: 'Ready later',
        currentState: 'ok',
        expected: 'ok',
        status: 'READY',
        decision: 'Confirmed',
      })
      .expect(201);

    const inbox = await request(app.getHttpServer())
      .get('/decisions-needed')
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);

    const match = (
      inbox.body.data as Array<{ featureId: number; question: string; status: string }>
    ).find((row) => row.featureId === featureId);
    expect(match).toMatchObject({
      featureId,
      featureTitle: 'Inbox feature',
      question: 'Ship without RFC?',
      status: 'DECISION_REQUIRED',
    });
    expect(
      (inbox.body.data as Array<{ featureId: number; question: string }>).some(
        (row) =>
          row.featureId === featureId && row.question === 'Ready later',
      ),
    ).toBe(false);

    await request(app.getHttpServer()).get('/decisions-needed').expect(401);
  });

  it('lists ambiguity-tracking rows with optional status filter', async () => {
    const created = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Ambiguity table feature',
        problem: 'Need Ready and Investigating rows for tracking table',
        riskTier: 'P3',
        processTrack: 'LIGHT',
      })
      .expect(201);
    const featureId = created.body.data.id as number;

    await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        question: 'Investigating row?',
        currentState: 'unclear',
        expected: 'known',
        status: 'INVESTIGATING',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/features/${featureId}/scouting`)
      .set('Authorization', `Bearer ${developerToken}`)
      .send({
        question: 'Ready row?',
        currentState: 'ok',
        expected: 'ok',
        status: 'READY',
        decision: 'Confirmed',
      })
      .expect(201);

    const all = await request(app.getHttpServer())
      .get('/ambiguity-tracking')
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    const forFeature = (
      all.body.data as Array<{ featureId: number; status: string }>
    ).filter((row) => row.featureId === featureId);
    expect(forFeature.length).toBeGreaterThanOrEqual(2);

    const readyOnly = await request(app.getHttpServer())
      .get('/ambiguity-tracking')
      .query({ status: 'READY' })
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(
      (readyOnly.body.data as Array<{ featureId: number; status: string }>).every(
        (row) => row.status === 'READY',
      ),
    ).toBe(true);
    expect(
      (readyOnly.body.data as Array<{ featureId: number; question: string }>).some(
        (row) =>
          row.featureId === featureId && row.question === 'Ready row?',
      ),
    ).toBe(true);

    await request(app.getHttpServer()).get('/ambiguity-tracking').expect(401);
  });

  it('PO/PM manage Feature BLOCKS relations', async () => {
    const a = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Auth hardening',
        problem: 'Need login polish before sync',
        riskTier: 'P2',
        processTrack: 'RFC',
      })
      .expect(201);
    const b = await request(app.getHttpServer())
      .post('/features')
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        projectId,
        title: 'Docs sync',
        problem: 'Blocked until auth is stable',
        riskTier: 'P1',
        processTrack: 'RFC',
      })
      .expect(201);
    const fromId = a.body.data.id as number;
    const toId = b.body.data.id as number;

    await request(app.getHttpServer())
      .post('/feature-relations')
      .set('Authorization', `Bearer ${developerToken}`)
      .send({ fromFeatureId: fromId, toFeatureId: toId })
      .expect(403);

    await request(app.getHttpServer())
      .post('/feature-relations')
      .set('Authorization', `Bearer ${poToken}`)
      .send({ fromFeatureId: fromId, toFeatureId: fromId })
      .expect(400);

    const created = await request(app.getHttpServer())
      .post('/feature-relations')
      .set('Authorization', `Bearer ${poToken}`)
      .send({ fromFeatureId: fromId, toFeatureId: toId, type: 'BLOCKS' })
      .expect(201);
    expect(created.body.data).toMatchObject({
      fromFeatureId: fromId,
      toFeatureId: toId,
      type: 'BLOCKS',
    });
    const relationId = created.body.data.id as number;

    await request(app.getHttpServer())
      .post('/feature-relations')
      .set('Authorization', `Bearer ${poToken}`)
      .send({ fromFeatureId: fromId, toFeatureId: toId })
      .expect(400);

    const list = await request(app.getHttpServer())
      .get('/feature-relations')
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);
    expect(
      (list.body.data as Array<{ id: number }>).some(
        (row) => row.id === relationId,
      ),
    ).toBe(true);

    const removed = await request(app.getHttpServer())
      .delete(`/feature-relations/${relationId}`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(200);
    expect(removed.body.data.id).toBe(relationId);

    await request(app.getHttpServer())
      .delete(`/feature-relations/${relationId}`)
      .set('Authorization', `Bearer ${poToken}`)
      .expect(404);

    await request(app.getHttpServer()).get('/feature-relations').expect(401);
  });
});
