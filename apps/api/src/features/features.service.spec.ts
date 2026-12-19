import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FeaturesService } from '@api/features/features.service.js';
import type { Feature } from '@api/features/entities/feature.entity.js';

describe('FeaturesService', () => {
  const repo = {
    create: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
    findOneBy: vi.fn(),
  };
  const scoutingRepo = {
    count: vi.fn(),
  };
  const rfcCheckRepo = {
    findOneBy: vi.fn(),
  };
  const rfcDocumentRepo = {
    findOneBy: vi.fn(),
  };
  const uxDesignRepo = {
    findOneBy: vi.fn(),
  };
  const testPlanRepo = {
    findOneBy: vi.fn(),
  };
  const raciRepo = {
    find: vi.fn(),
  };
  const implementationLogRepo = {
    findOneBy: vi.fn(),
  };
  const testingChecklistRepo = {
    findOneBy: vi.fn(),
  };
  const reviewChecklistRepo = {
    findOneBy: vi.fn(),
  };
  const stageHistoryRepo = {
    create: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
  };
  const docsSyncService = {
    requireProjectEntity: vi.fn(),
  };
  const accessService = {
    assertCanAccessProject: vi.fn(async () => undefined),
    allowedProjectIdSet: vi.fn(async () => null),
  };

  let service: FeaturesService;

  const baseFeature = {
    id: 1,
    projectId: 1,
    title: 'Docs Sync',
    problem: 'Decisions never land in docs/',
    riskTier: 'P2' as const,
    processTrack: 'RFC' as const,
    currentStage: 'IDEA' as const,
    createdByUserId: 9,
    createdAt: new Date('2026-09-15T10:00:00.000Z'),
    updatedAt: new Date('2026-09-15T10:00:00.000Z'),
  } satisfies Feature;

  beforeEach(() => {
    vi.clearAllMocks();
    stageHistoryRepo.create.mockImplementation((row) => row);
    stageHistoryRepo.save.mockResolvedValue({});
    docsSyncService.requireProjectEntity.mockResolvedValue({ id: 1 });
    service = new FeaturesService(
      repo as never,
      scoutingRepo as never,
      rfcCheckRepo as never,
      rfcDocumentRepo as never,
      uxDesignRepo as never,
      testPlanRepo as never,
      raciRepo as never,
      implementationLogRepo as never,
      testingChecklistRepo as never,
      reviewChecklistRepo as never,
      stageHistoryRepo as never,
      docsSyncService as never,
      accessService as never,
    );
  });

  it('creates a feature at IDEA stage and records history', async () => {
    repo.create.mockReturnValue(baseFeature);
    repo.save.mockResolvedValue(baseFeature);

    const result = await service.create(
      {
        projectId: 1,
        title: '  Docs Sync  ',
        problem: '  Decisions never land in docs/  ',
        riskTier: 'P2',
        processTrack: 'RFC',
      },
      9,
    );

    expect(repo.create).toHaveBeenCalledWith({
      projectId: 1,
      title: 'Docs Sync',
      problem: 'Decisions never land in docs/',
      riskTier: 'P2',
      processTrack: 'RFC',
      currentStage: 'IDEA',
      createdByUserId: 9,
    });
    expect(result.currentStage).toBe('IDEA');
    expect(result.processTrack).toBe('RFC');
    expect(stageHistoryRepo.create).toHaveBeenCalledWith({
      featureId: 1,
      fromStage: null,
      toStage: 'IDEA',
      changedByUserId: 9,
    });
  });

  it('throws NotFoundException when missing', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findById(99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists stage history oldest first', async () => {
    repo.findOneBy.mockResolvedValue(baseFeature);
    const createdAt = new Date('2026-09-15T10:00:00.000Z');
    stageHistoryRepo.find.mockResolvedValue([
      {
        id: 1,
        featureId: 1,
        fromStage: null,
        toStage: 'IDEA',
        changedByUserId: 9,
        createdAt,
      },
      {
        id: 2,
        featureId: 1,
        fromStage: 'IDEA',
        toStage: 'SCOUTING',
        changedByUserId: 9,
        createdAt,
      },
    ]);

    const rows = await service.listStageHistory(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      fromStage: null,
      toStage: 'IDEA',
      createdAt: createdAt.toISOString(),
    });
    expect(stageHistoryRepo.find).toHaveBeenCalledWith({
      where: { featureId: 1 },
      order: { id: 'ASC' },
    });
  });

  it('advances IDEA → SCOUTING and records history', async () => {
    const feature = { ...baseFeature };
    repo.findOneBy.mockResolvedValue(feature);
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.advanceStage(1, { stage: 'SCOUTING' }, 9);
    expect(result.currentStage).toBe('SCOUTING');
    expect(stageHistoryRepo.create).toHaveBeenCalledWith({
      featureId: 1,
      fromStage: 'IDEA',
      toStage: 'SCOUTING',
      changedByUserId: 9,
    });
  });

  it('rejects skipping IDEA → RFC', async () => {
    repo.findOneBy.mockResolvedValue({ ...baseFeature });
    await expect(
      service.advanceStage(1, { stage: 'RFC' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(stageHistoryRepo.save).not.toHaveBeenCalled();
  });

  it('blocks SCOUTING → RFC when open scouting rows exist', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'SCOUTING',
    });
    scoutingRepo.count.mockResolvedValue(2);

    await expect(
      service.advanceStage(1, { stage: 'RFC' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows SCOUTING → RFC when scouting is clear', async () => {
    const feature = { ...baseFeature, currentStage: 'SCOUTING' as const };
    repo.findOneBy.mockResolvedValue(feature);
    scoutingRepo.count.mockResolvedValue(0);
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.advanceStage(1, { stage: 'RFC' }, 9);
    expect(result.currentStage).toBe('RFC');
  });

  it('blocks RFC → RACI without ready RFC check', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'RFC',
    });
    rfcCheckRepo.findOneBy.mockResolvedValue(null);

    await expect(
      service.advanceStage(1, { stage: 'RACI' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows Light track RFC → RACI when check is NOT_NEEDED', async () => {
    const feature = {
      ...baseFeature,
      processTrack: 'LIGHT' as const,
      riskTier: 'P3' as const,
      currentStage: 'RFC' as const,
    };
    repo.findOneBy.mockResolvedValue(feature);
    rfcCheckRepo.findOneBy.mockResolvedValue({ status: 'NOT_NEEDED' });
    uxDesignRepo.findOneBy.mockResolvedValue({ status: 'NOT_NEEDED' });
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.advanceStage(1, { stage: 'RACI' }, 9);
    expect(result.currentStage).toBe('RACI');
  });

  it('blocks Light track RFC → RACI when UX design missing', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      processTrack: 'LIGHT',
      riskTier: 'P3',
      currentStage: 'RFC',
    });
    rfcCheckRepo.findOneBy.mockResolvedValue({ status: 'NOT_NEEDED' });
    uxDesignRepo.findOneBy.mockResolvedValue(null);

    await expect(
      service.advanceStage(1, { stage: 'RACI' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks Light track RFC → RACI when check is ACCEPTED', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      processTrack: 'LIGHT',
      riskTier: 'P3',
      currentStage: 'RFC',
    });
    rfcCheckRepo.findOneBy.mockResolvedValue({ status: 'ACCEPTED' });

    await expect(
      service.advanceStage(1, { stage: 'RACI' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks RFC track → RACI when check is only NOT_NEEDED', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'RFC',
    });
    rfcCheckRepo.findOneBy.mockResolvedValue({ status: 'NOT_NEEDED' });

    await expect(
      service.advanceStage(1, { stage: 'RACI' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks RFC track → RACI when check ACCEPTED but document missing', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'RFC',
    });
    rfcCheckRepo.findOneBy.mockResolvedValue({ status: 'ACCEPTED' });
    rfcDocumentRepo.findOneBy.mockResolvedValue(null);

    await expect(
      service.advanceStage(1, { stage: 'RACI' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows RFC track → RACI when check and document are ACCEPTED', async () => {
    const feature = { ...baseFeature, currentStage: 'RFC' as const };
    repo.findOneBy.mockResolvedValue(feature);
    rfcCheckRepo.findOneBy.mockResolvedValue({ status: 'ACCEPTED' });
    rfcDocumentRepo.findOneBy.mockResolvedValue({ status: 'ACCEPTED' });
    uxDesignRepo.findOneBy.mockResolvedValue({ status: 'READY' });
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.advanceStage(1, { stage: 'RACI' }, 9);
    expect(result.currentStage).toBe('RACI');
  });

  it('blocks RFC track → RACI when UX design is not READY', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'RFC',
    });
    rfcCheckRepo.findOneBy.mockResolvedValue({ status: 'ACCEPTED' });
    rfcDocumentRepo.findOneBy.mockResolvedValue({ status: 'ACCEPTED' });
    uxDesignRepo.findOneBy.mockResolvedValue({ status: 'NOT_NEEDED' });

    await expect(
      service.advanceStage(1, { stage: 'RACI' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects P1 + LIGHT on create', async () => {
    await expect(
      service.create(
        {
          projectId: 1,
          title: 'Auth',
          problem: 'Critical auth change',
          riskTier: 'P1',
          processTrack: 'LIGHT',
        },
        9,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates processTrack before Implementation', async () => {
    const feature = { ...baseFeature, currentStage: 'SCOUTING' as const };
    repo.findOneBy.mockResolvedValue(feature);
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.update(1, { processTrack: 'LIGHT', riskTier: 'P3' });
    expect(result.processTrack).toBe('LIGHT');
    expect(result.riskTier).toBe('P3');
  });

  it('locks processTrack after Implementation starts', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'IMPLEMENTATION',
    });

    await expect(
      service.update(1, { processTrack: 'LIGHT', riskTier: 'P3' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks RACI → IMPLEMENTATION without complete matrix', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'RACI',
    });
    raciRepo.find.mockResolvedValue([
      {
        stepName: 'Implement it',
        poValue: 'I',
        pmValue: 'I',
        developerValue: 'R',
        qaValue: 'I',
        designerValue: 'C',
        techLeadValue: 'C',
      },
    ]);

    await expect(
      service.advanceStage(1, { stage: 'IMPLEMENTATION' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows RACI → IMPLEMENTATION when every row has R and A', async () => {
    const feature = { ...baseFeature, currentStage: 'RACI' as const };
    repo.findOneBy.mockResolvedValue(feature);
    raciRepo.find.mockResolvedValue([
      {
        stepName: 'Implement it',
        poValue: 'A',
        pmValue: 'I',
        developerValue: 'R',
        qaValue: 'I',
        designerValue: 'C',
        techLeadValue: 'C',
      },
    ]);
    testPlanRepo.findOneBy.mockResolvedValue({ status: 'READY' });
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.advanceStage(1, { stage: 'IMPLEMENTATION' }, 9);
    expect(result.currentStage).toBe('IMPLEMENTATION');
  });

  it('blocks RACI → IMPLEMENTATION when test plan missing', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'RACI',
    });
    raciRepo.find.mockResolvedValue([
      {
        stepName: 'Implement it',
        poValue: 'A',
        pmValue: 'I',
        developerValue: 'R',
        qaValue: 'I',
        designerValue: 'C',
        techLeadValue: 'C',
      },
    ]);
    testPlanRepo.findOneBy.mockResolvedValue(null);

    await expect(
      service.advanceStage(1, { stage: 'IMPLEMENTATION' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks IMPLEMENTATION → TESTING without ready log', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'IMPLEMENTATION',
    });
    implementationLogRepo.findOneBy.mockResolvedValue(null);

    await expect(
      service.advanceStage(1, { stage: 'TESTING' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows IMPLEMENTATION → TESTING when log is READY_FOR_TEST', async () => {
    const feature = {
      ...baseFeature,
      currentStage: 'IMPLEMENTATION' as const,
    };
    repo.findOneBy.mockResolvedValue(feature);
    implementationLogRepo.findOneBy.mockResolvedValue({
      status: 'READY_FOR_TEST',
      summary: 'Built reminders API',
    });
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.advanceStage(1, { stage: 'TESTING' }, 9);
    expect(result.currentStage).toBe('TESTING');
  });

  it('blocks TESTING → REVIEW without passed checklist', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'TESTING',
    });
    testingChecklistRepo.findOneBy.mockResolvedValue(null);

    await expect(
      service.advanceStage(1, { stage: 'REVIEW' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows TESTING → REVIEW when checklist is PASSED', async () => {
    const feature = { ...baseFeature, currentStage: 'TESTING' as const };
    repo.findOneBy.mockResolvedValue(feature);
    testingChecklistRepo.findOneBy.mockResolvedValue({
      status: 'PASSED',
      unitOrIntegrationPassed: true,
      acceptanceValidated: true,
      noOpenDecisionRequired: true,
      summary: 'QA accepted reminders AC',
    });
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.advanceStage(1, { stage: 'REVIEW' }, 9);
    expect(result.currentStage).toBe('REVIEW');
  });

  it('blocks REVIEW → RELEASE without approved checklist', async () => {
    repo.findOneBy.mockResolvedValue({
      ...baseFeature,
      currentStage: 'REVIEW',
    });
    reviewChecklistRepo.findOneBy.mockResolvedValue(null);

    await expect(
      service.advanceStage(1, { stage: 'RELEASE' }, 9),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows REVIEW → RELEASE when checklist is APPROVED', async () => {
    const feature = { ...baseFeature, currentStage: 'REVIEW' as const };
    repo.findOneBy.mockResolvedValue(feature);
    reviewChecklistRepo.findOneBy.mockResolvedValue({
      status: 'APPROVED',
      acceptanceCriteriaMet: true,
      noOpenDecisionRequired: true,
      rfcResolved: true,
      testingEvidenceReviewed: true,
      docsUpdatedIfNeeded: true,
      summary: 'DoD complete',
    });
    repo.save.mockImplementation(async (row: Feature) => row);

    const result = await service.advanceStage(1, { stage: 'RELEASE' }, 9);
    expect(result.currentStage).toBe('RELEASE');
  });
});
