import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  ApplyProjectImportResult,
  AuthUser,
  ImportPreview,
  ImportPreviewSource,
  ImportStageDrafts,
} from '@scoutbook/types';
import { AiService } from '@api/ai/ai.service.js';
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
import {
  buildRepoScoutUserPrompt,
  mergeRepoScoutAi,
  parseRepoScoutAiJson,
  repoScoutSystemPrompt,
} from '@api/project-import/repo-scout-ai.js';

const MAX_URLS = 5;

@Injectable()
export class ProjectImportService {
  constructor(
    private readonly github: GithubReadClient,
    private readonly docsSync: DocsSyncService,
    private readonly featuresService: FeaturesService,
    private readonly scoutingService: ScoutingService,
    private readonly aiService: AiService,
  ) {}

  /** Compat: single URL without AI (tests / callers). */
  async analyze(repoUrlRaw: string): Promise<ImportPreview> {
    return this.analyzeMany({ repoUrls: [repoUrlRaw] });
  }

  async analyzeMany(opts: {
    repoUrl?: string;
    repoUrls?: string[];
    userId?: number;
  }): Promise<ImportPreview> {
    const urls = normalizeUrlList(opts.repoUrl, opts.repoUrls);
    if (!urls.length) {
      throw new BadRequestException('Provide repoUrl or repoUrls (1–5)');
    }

    const previews: ImportPreview[] = [];
    for (const raw of urls) {
      previews.push(await this.analyzeOne(raw));
    }

    let merged = mergeHeuristicPreviews(previews);
    if (opts.userId != null) {
      merged = await this.maybeAiEnhance(opts.userId, merged);
    }
    return merged;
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
    const stageDrafts = clipIncomingDrafts(dto.stageDrafts);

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

    return {
      feature: advanced,
      added: rows.length,
      rows,
      ...(stageDrafts ? { stageDrafts } : {}),
    };
  }

  private async analyzeOne(repoUrlRaw: string): Promise<ImportPreview> {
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

    const preview = buildImportPreview({
      owner,
      repo,
      repoUrl,
      meta,
      rootNames,
      packageJsonText,
      usedDocsSyncToken,
    });
    return {
      ...preview,
      sources: [
        {
          owner,
          repo,
          repoUrl,
          signals: preview.signals,
        },
      ],
      aiEnhanced: false,
    };
  }

  private async maybeAiEnhance(
    userId: number,
    preview: ImportPreview,
  ): Promise<ImportPreview> {
    const raw = await this.aiService.tryCompleteJson(
      userId,
      repoScoutSystemPrompt(),
      buildRepoScoutUserPrompt(preview),
    );
    if (!raw) return preview;
    try {
      const parsed = parseRepoScoutAiJson(raw);
      return mergeRepoScoutAi(preview, parsed);
    } catch {
      return preview;
    }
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

function normalizeUrlList(
  repoUrl?: string,
  repoUrls?: string[],
): string[] {
  const raw = [
    ...(repoUrls ?? []),
    ...(repoUrl ? [repoUrl] : []),
  ]
    .map((u) => u.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of raw) {
    const key = u.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(u);
    if (out.length >= MAX_URLS) break;
  }
  return out;
}

function mergeHeuristicPreviews(previews: ImportPreview[]): ImportPreview {
  const primary = previews[0];
  if (!primary) {
    throw new BadRequestException('No repos to analyze');
  }
  if (previews.length === 1) return primary;

  const sources: ImportPreviewSource[] = [];
  const signalSet = new Set<string>();
  const suggestions = [...primary.suggestions];
  const seenQ = new Set(
    primary.suggestions.map((s) => s.question.toLowerCase()),
  );

  for (const p of previews) {
    for (const src of p.sources ?? [
      {
        owner: p.owner,
        repo: p.repo,
        repoUrl: p.repoUrl,
        signals: p.signals,
      },
    ]) {
      sources.push(src);
      for (const sig of src.signals) signalSet.add(sig);
    }
    for (const s of p.suggestions) {
      const key = s.question.toLowerCase();
      if (seenQ.has(key)) continue;
      seenQ.add(key);
      suggestions.push(s);
      if (suggestions.length >= 8) break;
    }
  }

  const names = sources.map((s) => `${s.owner}/${s.repo}`).join(', ');
  return {
    ...primary,
    suggestedTitle:
      previews.length > 1
        ? `Brownfield: learn from ${sources.length} similar repos`
        : primary.suggestedTitle,
    suggestedProblem:
      previews.length > 1
        ? `Align our Feature with patterns from ${names}.`
        : primary.suggestedProblem,
    developerNotes: [
      primary.developerNotes,
      ...previews.slice(1).map((p) => p.developerNotes),
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 500),
    signals: [...signalSet].slice(0, 24),
    suggestions: suggestions.slice(0, 8),
    sources,
    usedDocsSyncToken: previews.some((p) => p.usedDocsSyncToken),
    aiEnhanced: false,
  };
}

function clipIncomingDrafts(
  drafts: ImportStageDrafts | undefined,
): ImportStageDrafts | undefined {
  if (!drafts || typeof drafts !== 'object') return undefined;
  const out: ImportStageDrafts = {};
  for (const key of [
    'rfcSummary',
    'uxHappy',
    'testPlanNotes',
    'implementationSummary',
  ] as const) {
    const value = drafts[key];
    if (typeof value === 'string' && value.trim()) {
      out[key] = value.trim().slice(0, 500);
    }
  }
  return Object.keys(out).length ? out : undefined;
}
