import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectImportService } from '@api/project-import/project-import.service.js';

describe('ProjectImportService (RFC 0042)', () => {
  const github = {
    fetchRepo: vi.fn(),
    fetchRootContents: vi.fn(),
    fetchFileText: vi.fn(),
  };
  const docsSync = {
    tryResolveAccessToken: vi.fn(),
  };
  const featuresService = {
    create: vi.fn(),
    advanceStage: vi.fn(),
  };
  const scoutingService = {
    create: vi.fn(),
  };
  const aiService = {
    tryCompleteJson: vi.fn().mockResolvedValue(null),
  };

  let service: ProjectImportService;

  beforeEach(() => {
    vi.clearAllMocks();
    docsSync.tryResolveAccessToken.mockResolvedValue(null);
    aiService.tryCompleteJson.mockResolvedValue(null);
    github.fetchRepo.mockResolvedValue({
      description: 'Demo',
      default_branch: 'main',
      language: 'TypeScript',
      topics: [],
    });
    github.fetchRootContents.mockResolvedValue([
      { name: 'package.json', type: 'file' },
      { name: 'README.md', type: 'file' },
    ]);
    github.fetchFileText.mockResolvedValue(
      JSON.stringify({ name: 'demo', scripts: { test: 'vitest' } }),
    );
    service = new ProjectImportService(
      github as never,
      docsSync as never,
      featuresService as never,
      scoutingService as never,
      aiService as never,
    );
  });

  it('analyze returns preview without writing Feature', async () => {
    const preview = await service.analyze('acme/demo');
    expect(preview.owner).toBe('acme');
    expect(preview.repo).toBe('demo');
    expect(preview.suggestions.length).toBeGreaterThan(0);
    expect(featuresService.create).not.toHaveBeenCalled();
  });

  it('analyze rejects invalid repoUrl', async () => {
    await expect(service.analyze('not-a-repo')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('analyzeMany merges multiple repos without AI when no key', async () => {
    github.fetchRepo
      .mockResolvedValueOnce({
        description: 'A',
        default_branch: 'main',
        language: 'TypeScript',
        topics: ['auth'],
      })
      .mockResolvedValueOnce({
        description: 'B',
        default_branch: 'main',
        language: 'Go',
        topics: ['api'],
      });
    const preview = await service.analyzeMany({
      repoUrls: ['acme/one', 'acme/two'],
      userId: 1,
    });
    expect(preview.sources?.length).toBe(2);
    expect(preview.suggestedTitle).toMatch(/similar repos/i);
    expect(aiService.tryCompleteJson).toHaveBeenCalled();
    expect(preview.aiEnhanced).toBeFalsy();
  });

  it('apply creates Feature, advances to SCOUTING, creates rows', async () => {
    featuresService.create.mockResolvedValue({
      id: 10,
      title: 'Brownfield: acme/demo',
      currentStage: 'IDEA',
    });
    featuresService.advanceStage.mockResolvedValue({
      id: 10,
      title: 'Brownfield: acme/demo',
      currentStage: 'SCOUTING',
    });
    scoutingService.create.mockResolvedValue({
      id: 1,
      featureId: 10,
      status: 'INVESTIGATING',
    });

    const result = await service.apply(
      {
        projectId: 1,
        repoUrl: 'https://github.com/acme/demo',
        suggestions: [
          {
            question: 'Scope?',
            currentState: 'Unknown',
            expected: 'Agreed',
          },
        ],
      },
      { id: 1, email: 'po@x.com', role: 'PO' },
    );

    expect(featuresService.create).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 1 }),
      1,
    );
    expect(featuresService.advanceStage).toHaveBeenCalledWith(
      10,
      { stage: 'SCOUTING' },
      1,
    );
    expect(result.added).toBe(1);
    expect(result.feature.currentStage).toBe('SCOUTING');
  });
});
