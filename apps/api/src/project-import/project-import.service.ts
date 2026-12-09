import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  ApplyProjectImportResult,
  AuthUser,
  ImportPreview,
} from '@scoutbook/types';
import { DocsSyncService } from '@api/docs-sync/docs-sync.service.js';
import {
  normalizeGithubRepoUrl,
  parseGithubRepoUrl,
} from '@api/docs-sync/github/github-api.client.js';
import { FeaturesService } from '@api/features/features.service.js';
import { ScoutingService } from '@api/features/scouting.service.js';
import { ApplyProjectImportDto } from '@api/project-import/dto/apply-project-import.dto.js';
import { GithubReadClient } from '@api/project-import/github-read.client.js';
import { buildImportPreview } from '@api/project-import/heuristics.js';

@Injectable()
export class ProjectImportService {
  constructor(
    private readonly github: GithubReadClient,
    private readonly docsSync: DocsSyncService,
    private readonly featuresService: FeaturesService,
    private readonly scoutingService: ScoutingService,
  ) {}

  async analyze(repoUrlRaw: string): Promise<ImportPreview> {
    const { owner, repo, repoUrl, token, usedDocsSyncToken } =
      await this.resolveRepo(repoUrlRaw);

    const meta = await this.github.fetchRepo(owner, repo, token);
    const root = await this.github.fetchRootContents(owner, repo, token);
    const rootNames = root.map((item) => item.name).filter(Boolean);

    let packageJsonText: string | null = null;
    if (rootNames.some((n) => n.toLowerCase() === 'package.json')) {
      packageJsonText = await this.github.fetchFileText(
        owner,
        repo,
        'package.json',
        token,
      );
    }

    return buildImportPreview({
      owner,
      repo,
      repoUrl,
      meta,
      rootNames,
      packageJsonText,
      usedDocsSyncToken,
    });
  }

  async apply(
    dto: ApplyProjectImportDto,
    user: AuthUser,
  ): Promise<ApplyProjectImportResult> {
    if (!dto.suggestions.length) {
      throw new BadRequestException('At least one suggestion is required');
    }

    const preview = await this.analyze(dto.repoUrl);
    const title = (dto.title ?? preview.suggestedTitle).trim();
    const problem = (dto.problem ?? preview.suggestedProblem).trim();
    const riskTier = dto.riskTier ?? preview.suggestedRiskTier;
    const processTrack = dto.processTrack ?? preview.suggestedProcessTrack;

    const feature = await this.featuresService.create(
      {
        projectId: dto.projectId,
        title,
        problem,
        riskTier,
        processTrack,
      },
      user.id,
    );

    const advanced = await this.featuresService.advanceStage(
      feature.id,
      { stage: 'SCOUTING' },
      user.id,
    );

    const rows = [];
    for (const s of dto.suggestions) {
      const row = await this.scoutingService.create(
        advanced.id,
        {
          question: s.question,
          currentState: s.currentState,
          expected: s.expected,
          decision: '',
          status: 'INVESTIGATING',
        },
        user.role,
      );
      rows.push(row);
    }

    return { feature: advanced, added: rows.length, rows };
  }

  private async resolveRepo(repoUrlRaw: string): Promise<{
    owner: string;
    repo: string;
    repoUrl: string;
    token: string | null;
    usedDocsSyncToken: boolean;
  }> {
    let repoUrl: string;
    let owner: string;
    let repo: string;
    try {
      repoUrl = normalizeGithubRepoUrl(repoUrlRaw);
      ({ owner, repo } = parseGithubRepoUrl(repoUrl));
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid repoUrl',
      );
    }

    const token = await this.docsSync.tryResolveAccessToken();
    return {
      owner,
      repo,
      repoUrl,
      token,
      usedDocsSyncToken: Boolean(token),
    };
  }
}
