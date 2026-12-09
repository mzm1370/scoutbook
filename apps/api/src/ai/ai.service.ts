import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  AiApplyScoutingResult,
  AiConnection as AiConnectionContract,
  AiScoutingSuggestion,
  AiSuggestScoutingResult,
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
  parseScoutingSuggestions,
  XAI_CHAT_CLIENT,
  type XaiChatClient,
} from '@api/ai/xai-client.js';
import { FeaturesService } from '@api/features/features.service.js';
import { ScoutingService } from '@api/features/scouting.service.js';

@Injectable()
export class AiService {
  private readonly xai: XaiChatClient;

  constructor(
    @InjectRepository(AiConnection)
    private readonly connectionRepo: Repository<AiConnection>,
    private readonly featuresService: FeaturesService,
    private readonly scoutingService: ScoutingService,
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

    const system = [
      'You help a software team write short Scoutbook scouting checklist rows.',
      'Return ONLY valid JSON: {"suggestions":[{"question":"...","currentState":"...","expected":"..."}]}',
      'At most 5 suggestions. Fields must be short sentences (question ≤200 chars, others ≤300).',
      'Do not invent final decisions. Prefer clarifying open questions.',
      'Do not write code.',
    ].join(' ');

    const user = [
      `Feature title: ${feature.title}`,
      `Problem: ${feature.problem}`,
      `Risk tier: ${feature.riskTier}`,
      `Process track: ${feature.processTrack}`,
      `Existing scouting questions:\n- ${existingQs}`,
      'Suggest additional scouting questions that are not duplicates.',
    ].join('\n');

    const raw = await this.xai.completeJson(apiKey, system, user);
    const suggestions = parseScoutingSuggestions(raw);
    return { suggestions };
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
