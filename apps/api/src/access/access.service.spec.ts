import { ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defaultAccessAbilityMatrix,
  defaultAccessMenuMatrix,
  defineAbilitiesFor,
  menusForRole,
} from '@scoutbook/types';
import { AccessService } from '@api/access/access.service.js';

describe('AccessService (RFC 0047 / 0048)', () => {
  const policyRepo = {
    findOneBy: vi.fn(),
    create: vi.fn((x) => x),
    save: vi.fn(async (x) => x),
  };
  const projectAccessRepo = {
    find: vi.fn(),
    delete: vi.fn(),
    create: vi.fn((x) => x),
    save: vi.fn(async (x) => x),
  };
  const usersRepo = {
    find: vi.fn(),
    findOneBy: vi.fn(),
  };
  const projectsRepo = {
    find: vi.fn(),
  };

  let service: AccessService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AccessService(
      policyRepo as never,
      projectAccessRepo as never,
      usersRepo as never,
      projectsRepo as never,
    );
  });

  it('menusForRole returns System-only keys for ADMIN', () => {
    const matrix = defaultAccessMenuMatrix();
    expect(menusForRole('ADMIN', matrix)).toEqual([
      'users',
      'settings',
      'access',
    ]);
  });

  it('default ability matrix matches prior CASL defaults', () => {
    const matrix = defaultAccessAbilityMatrix();
    expect(matrix.PO['create.Feature']).toBe(true);
    expect(matrix.DEVELOPER['create.Feature']).toBe(false);
    expect(matrix.PM['manage.Raci']).toBe(true);
    expect(matrix.QA['manage.Raci']).toBe(false);
    expect(defineAbilitiesFor('PO', matrix.PO).can('create', 'Feature')).toBe(
      true,
    );
    expect(
      defineAbilitiesFor('DEVELOPER', matrix.DEVELOPER).can('manage', 'Raci'),
    ).toBe(false);
  });

  it('getMatrix includes abilityMatrix', async () => {
    policyRepo.findOneBy.mockResolvedValue({
      id: 1,
      menusJson: defaultAccessMenuMatrix(),
      abilitiesJson: defaultAccessAbilityMatrix(),
    });
    await service.onModuleInit();
    const result = await service.getMatrix();
    expect(result.abilityCatalog.length).toBeGreaterThan(0);
    expect(result.abilityMatrix.PO['create.Feature']).toBe(true);
  });

  it('empty project access rows means all projects allowed', async () => {
    projectAccessRepo.find.mockResolvedValue([]);
    const set = await service.allowedProjectIdSet(5);
    expect(set).toBeNull();
    const projects = [
      { id: 1, name: 'A' },
      { id: 2, name: 'B' },
    ] as never[];
    const filtered = await service.filterProjectsForUser(
      { id: 5, email: 'd@x.com', role: 'DEVELOPER' },
      projects,
    );
    expect(filtered).toHaveLength(2);
  });

  it('configured rows filter projects; Admin bypasses', async () => {
    projectAccessRepo.find.mockResolvedValue([
      { userId: 5, projectId: 1, allowed: true },
      { userId: 5, projectId: 2, allowed: false },
    ]);
    const projects = [
      { id: 1, name: 'A' },
      { id: 2, name: 'B' },
    ] as never[];
    const filtered = await service.filterProjectsForUser(
      { id: 5, email: 'd@x.com', role: 'DEVELOPER' },
      projects,
    );
    expect(filtered.map((p) => p.id)).toEqual([1]);

    const adminAll = await service.filterProjectsForUser(
      { id: 1, email: 'a@x.com', role: 'ADMIN' },
      projects,
    );
    expect(adminAll).toHaveLength(2);
  });

  it('assertCanAccessProject forbids denied project', async () => {
    projectAccessRepo.find.mockResolvedValue([
      { userId: 5, projectId: 1, allowed: false },
    ]);
    await expect(
      service.assertCanAccessProject(
        { id: 5, email: 'd@x.com', role: 'DEVELOPER' },
        1,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
