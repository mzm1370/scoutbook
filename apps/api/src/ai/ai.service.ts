import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import type {
  AiApplyScoutingResult,
  AiConnection as AiConnectionContract,
  AiScoutingSuggestion,
  AiSuggestFieldsRequest,
  AiSuggestFieldsResult,
  AiSuggestReference,
  AiSuggestScoutingResult,
  AiSuggestSection,
  AuthUser,
  ScoutingEntry,
} from '@scoutbook/types';
import {
  decryptToken,
  encryptToken,
  parseEncryptionKey,
  tokenLastFour,
} from '@api/docs-sync/token-crypto.js';
import { UpsertAiConnectionDto } from '@api/ai/dto/upsert-ai-connection.dto.js';
import { AiConnection } from '@api/ai/entities/ai-connection.entity.js';
import {
  fetchXaiChatClient,
  parseFieldSuggestions,
  parseScoutingSuggestions,
  XAI_CHAT_CLIENT,
  type XaiChatClient,
} from '@api/ai/xai-client.js';
import { DocsSyncService } from '@api/docs-sync/docs-sync.service.js';
import { Feature } from '@api/features/entities/feature.entity.js';
import { FeaturesService } from '@api/features/features.service.js';
import { ScoutingService } from '@api/features/scouting.service.js';

const PEER_FEATURE_LIMIT = 12;

const SECTION_KEYS: Record<AiSuggestSection, string[]> = {
  'new-feature': ['title', 'problem'],
  'import-enhance': [
    'title',
    'problem',
    'poNotes',
    'developerNotes',
    'qaNotes',
  ],
  'feature-define-help': ['title', 'problem', 'poNotes'],
  scouting: ['question', 'currentState', 'expected'],
  'rfc-check': ['summary'],
  'implementation-log': ['summary'],
};

@Injectable()
export class AiService {
  private readonly xai: XaiChatClient;

  constructor(
    @InjectRepository(AiConnection)
    private readonly connectionRepo: Repository<AiConnection>,
    @InjectRepository(Feature)
    private readonly featuresRepo: Repository<Feature>,
    private readonly featuresService: FeaturesService,
    private readonly scoutingService: ScoutingService,
    private readonly docsSyncService: DocsSyncService,
    private readonly config: ConfigService,
    @Optional() @Inject(XAI_CHAT_CLIENT) xaiClient?: XaiChatClient,
  ) {
    this.xai = xaiClient ?? fetchXaiChatClient;
  }

  async getConnection(userId: number): Promise<AiConnectionContract> {
    const row = await this.connectionRepo.findOneBy({ userId });
    return this.toStatus(row);
  }

  async upsertConnection(
    userId: number,
    dto: UpsertAiConnectionDto,
  ): Promise<AiConnectionContract> {
    const key = this.requireEncryptionKey();
    const apiKey = sanitizeApiKey(dto.apiKey);
    if (apiKey.length < 8) {
      throw new BadRequestException(
        'API key must be at least 8 ASCII characters (paste only the key from console.x.ai, not UI text)',
      );
    }
    let row = await this.connectionRepo.findOneBy({ userId });
    if (!row) {
      row = this.connectionRepo.create({
        userId,
        provider: 'XAI',
        encryptedApiKey: encryptToken(apiKey, key),
        apiKeyLastFour: tokenLastFour(apiKey),
      });
    } else {
      row.provider = 'XAI';
      row.encryptedApiKey = encryptToken(apiKey, key);
      row.apiKeyLastFour = tokenLastFour(apiKey);
    }
    const saved = await this.connectionRepo.save(row);
    return this.toStatus(saved);
  }

  async deleteConnection(userId: number): Promise<AiConnectionContract> {
    const row = await this.connectionRepo.findOneBy({ userId });
    if (!row) {
      throw new NotFoundException('AI connection not found');
    }
    await this.connectionRepo.remove(row);
    return this.toStatus(null);
  }

  async suggestScouting(
    featureId: number,
    userId: number,
  ): Promise<AiSuggestScoutingResult> {
    const feature = await this.featuresService.findById(featureId);
    const apiKey = await this.decryptUserKey(userId);
    const existing = await this.scoutingService.listForFeature(featureId);
    const existingQs = existing.map((e) => e.question).join('\n- ') || '(none)';
    const { block, referencesUsed } = await this.buildPeerContext({
      targetProjectId: feature.projectId,
      includeOtherProjects: true,
    });

    const system = [
      'You help a software team write short Scoutbook scouting checklist rows.',
      'Return ONLY valid JSON: {"suggestions":[{"question":"...","currentState":"...","expected":"..."}]}',
      'At most 5 suggestions. Fields must be short sentences (question ≤200 chars, others ≤300).',
      'Use peer Features from other projects as style/examples only — do not copy titles verbatim.',
      'Do not invent final decisions. Prefer clarifying open questions.',
      'Do not write code.',
    ].join(' ');

    const user = [
      `Feature title: ${feature.title}`,
      `Problem: ${feature.problem}`,
      `Risk tier: ${feature.riskTier}`,
      `Process track: ${feature.processTrack}`,
      `Existing scouting questions:\n- ${existingQs}`,
      block,
      'Suggest additional scouting questions that are not duplicates.',
    ].join('\n');

    const raw = await this.xai.completeJson(apiKey, system, user);
    const suggestions = parseScoutingSuggestions(raw);
    return { suggestions, referencesUsed };
  }

  /**
   * Opt-in text drafts for New Feature / Import / stage panels (RFC 0044).
   * Uses Features from other Projects as short examples.
   */
  async suggestFields(
    userId: number,
    dto: AiSuggestFieldsRequest,
  ): Promise<AiSuggestFieldsResult> {
    await this.docsSyncService.requireProjectEntity(dto.targetProjectId);
    const allowed = SECTION_KEYS[dto.section];
    if (!allowed?.length) {
      throw new BadRequestException('Unknown suggest section');
    }
    this.assertFieldBag(dto.fields);

    if (dto.featureId != null) {
      const feature = await this.featuresService.findById(dto.featureId);
      if (feature.projectId !== dto.targetProjectId) {
        throw new BadRequestException(
          'featureId must belong to targetProjectId',
        );
      }
    }

    const apiKey = await this.decryptUserKey(userId);
    const { block, referencesUsed } = await this.buildPeerContext({
      targetProjectId: dto.targetProjectId,
      includeOtherProjects: dto.includeOtherProjects !== false,
      referenceFeatureIds: dto.referenceFeatureIds,
    });

    const current = allowed
      .map((key) => `${key}: ${dto.fields[key]?.trim() || '(empty)'}`)
      .join('\n');

    const jsonShape = `Return ONLY valid JSON: {"suggestions":{${allowed
      .map((k) => `"${k}":"..."`)
      .join(',')}}}`;

    const system =
      dto.section === 'feature-define-help'
        ? [
            'You are a Product Owner coach helping a Scoutbook user who is stuck defining a Feature.',
            jsonShape,
            'If title/problem/poNotes are empty or vague, invent a crisp title and one-sentence problem from peer context.',
            'Prefer outcome language for buyers/users over engineering fluff.',
            'poNotes: short PO framing (why now, who cares) ≤500 chars; omit fluff if unused.',
            'Keep each value ≤500 chars. Drafts only — do not write code or invent secrets.',
            'Use peer Features as tone/examples only — do not copy titles verbatim.',
          ].join(' ')
        : [
            'You help a Scoutbook user write short process fields (PO/PM/Developer/QA).',
            jsonShape,
            'Keep each value a short sentence (≤500 chars). Prefer refining current text when present.',
            'Use peer Features from other projects as examples for tone and specificity.',
            'Do not write code. Do not invent secrets or credentials.',
          ].join(' ');

    const user = [
      `Section: ${dto.section}`,
      `Target project id: ${dto.targetProjectId}`,
      'Current fields:',
      current,
      block,
      dto.section === 'feature-define-help'
        ? 'User is stuck — rewrite title/problem/poNotes so a PO can Apply with confidence.'
        : 'Suggest improved field text for the allowed keys only.',
    ].join('\n');

    const raw = await this.xai.completeJson(apiKey, system, user);
    const suggestions = parseFieldSuggestions(raw, allowed);
    return { suggestions, referencesUsed };
  }

  /**
   * Repo Scout engineering merge (RFC 0045). Returns null when no Grok key —
   * caller keeps heuristics-only preview.
   */
  async tryCompleteJson(
    userId: number,
    system: string,
    user: string,
  ): Promise<string | null> {
    try {
      const apiKey = await this.decryptUserKey(userId);
      return await this.xai.completeJson(apiKey, system, user);
    } catch (error) {
      if (
        error instanceof BadRequestException &&
        /API key not configured|Invalid Grok|non-ASCII/i.test(
          String(error.message),
        )
      ) {
        return null;
      }
      throw error;
    }
  }

  private assertFieldBag(fields: Record<string, string>): void {
    const keys = Object.keys(fields);
    if (keys.length > 12) {
      throw new BadRequestException('At most 12 fields per suggest request');
    }
    for (const [key, value] of Object.entries(fields)) {
      if (typeof value !== 'string') {
        throw new BadRequestException('fields values must be strings');
      }
      if (key.length > 64 || value.length > 2000) {
        throw new BadRequestException(
          'field keys ≤64 chars and values ≤2000 chars',
        );
      }
    }
  }

  private async buildPeerContext(opts: {
    targetProjectId: number;
    includeOtherProjects: boolean;
    referenceFeatureIds?: number[];
  }): Promise<{ block: string; referencesUsed: AiSuggestReference[] }> {
    const refs: Feature[] = [];
    const seen = new Set<number>();

    if (opts.referenceFeatureIds?.length) {
      const explicit = await this.featuresRepo.find({
        where: { id: In(opts.referenceFeatureIds) },
        take: 8,
      });
      for (const row of explicit) {
        if (row.projectId == null) continue;
        if (!seen.has(row.id)) {
          seen.add(row.id);
          refs.push(row);
        }
      }
    }

    if (opts.includeOtherProjects && refs.length < PEER_FEATURE_LIMIT) {
      const peers = await this.featuresRepo.find({
        where: {
          projectId: Not(opts.targetProjectId),
        },
        order: { updatedAt: 'DESC' },
        take: PEER_FEATURE_LIMIT,
      });
      for (const row of peers) {
        if (row.projectId == null) continue;
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        refs.push(row);
        if (refs.length >= PEER_FEATURE_LIMIT) break;
      }
    }

    const referencesUsed: AiSuggestReference[] = refs.map((row) => ({
      id: row.id,
      projectId: row.projectId as number,
      title: row.title,
    }));

    if (!refs.length) {
      return {
        block: 'Peer Features from other projects: (none yet)',
        referencesUsed,
      };
    }

    const lines = refs.map(
      (row, i) =>
        `${i + 1}. [project ${row.projectId} #${row.id}] ${row.title} — ${row.problem.slice(0, 180)} (${row.currentStage}, ${row.riskTier}, ${row.processTrack})`,
    );
    return {
      block: `Peer Features from other projects:\n${lines.join('\n')}`,
      referencesUsed,
    };
  }

  async applyScouting(
    featureId: number,
    user: AuthUser,
    suggestions: AiScoutingSuggestion[],
  ): Promise<AiApplyScoutingResult> {
    await this.featuresService.findById(featureId);
    if (!suggestions.length) {
      throw new BadRequestException('At least one suggestion is required');
    }
    if (suggestions.length > 5) {
      throw new BadRequestException('At most 5 suggestions can be applied');
    }

    const created: ScoutingEntry[] = [];
    for (const s of suggestions) {
      const row = await this.scoutingService.create(
        featureId,
        {
          question: s.question,
          currentState: s.currentState,
          expected: s.expected,
          decision: '',
          status: 'INVESTIGATING',
        },
        user.role,
      );
      created.push(row);
    }
    return { added: created.length, rows: created };
  }

  private async decryptUserKey(userId: number): Promise<string> {
    const row = await this.connectionRepo.findOneBy({ userId });
    if (row?.encryptedApiKey) {
      const key = this.requireEncryptionKey();
      // Re-sanitize: older saves may contain pasted UI text with "→"
      return sanitizeApiKey(decryptToken(row.encryptedApiKey, key));
    }
    const envKey = sanitizeApiKey(
      this.config.get<string>('XAI_API_KEY') ?? '',
    );
    if (envKey.length >= 8) {
      return envKey;
    }
    throw new BadRequestException(
      'AI API key not configured — paste a Grok key from https://console.x.ai in Settings > AI assistant, or set XAI_API_KEY in apps/api/.env',
    );
  }

  private requireEncryptionKey(): string {
    const key = this.config.get<string>('DOCS_SYNC_ENCRYPTION_KEY');
    parseEncryptionKey(key);
    return key as string;
  }

  private toStatus(row: AiConnection | null): AiConnectionContract {
    if (!row) {
      const envKey = sanitizeApiKey(
        this.config.get<string>('XAI_API_KEY') ?? '',
      );
      if (envKey.length >= 8) {
        return {
          configured: true,
          provider: 'XAI',
          hasKey: true,
          apiKeyLastFour: tokenLastFour(envKey),
          updatedAt: null,
        };
      }
      return {
        configured: false,
        provider: 'XAI',
        hasKey: false,
        apiKeyLastFour: null,
        updatedAt: null,
      };
    }
    return {
      configured: true,
      provider: row.provider,
      hasKey: Boolean(row.encryptedApiKey),
      apiKeyLastFour: row.apiKeyLastFour,
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

/**
 * Strip quotes / "Bearer " prefix. Reject non-ASCII (e.g. "→" from copied UI
 * text) — HTTP Authorization headers must be ByteString (chars ≤ 255).
 */
export function sanitizeApiKey(raw: string): string {
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }
  if (/^bearer\s+/i.test(key)) {
    key = key.replace(/^bearer\s+/i, '').trim();
  }
  // Drop zero-width / BOM / newlines often introduced by paste
  key = key.replace(/[\u200B-\u200D\uFEFF\r\n\t]/g, '');
  if (/[^\x20-\x7E]/.test(key)) {
    throw new BadRequestException(
      'API key contains non-ASCII characters (for example an arrow "→"). ' +
        'Clear the key in Settings and paste only the key from console.x.ai — not instructions or Cursor text.',
    );
  }
  return key;
}
