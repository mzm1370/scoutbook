import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiService, sanitizeApiKey } from '@api/ai/ai.service.js';
import type { XaiChatClient } from '@api/ai/xai-client.js';
import { encryptToken } from '@api/docs-sync/token-crypto.js';

const KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('AiService (RFC 0041 / 0044)', () => {
  const connectionRepo = {
    findOneBy: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  };
  const featuresRepo = {
    find: vi.fn(),
  };
  const featuresService = {
    findById: vi.fn(),
  };
  const scoutingService = {
    listForFeature: vi.fn(),
    create: vi.fn(),
  };
  const docsSyncService = {
    requireProjectEntity: vi.fn(),
  };
  const config = {
    get: vi.fn((name: string) =>
      name === 'DOCS_SYNC_ENCRYPTION_KEY' ? KEY : undefined,
    ),
  };
  const xai: XaiChatClient = {
    completeJson: vi.fn(),
  };

  let service: AiService;

  beforeEach(() => {
    vi.clearAllMocks();
    connectionRepo.create.mockImplementation((row) => row);
    featuresRepo.find.mockResolvedValue([]);
    docsSyncService.requireProjectEntity.mockResolvedValue({ id: 1 });
    service = new AiService(
      connectionRepo as never,
      featuresRepo as never,
      featuresService as never,
      scoutingService as never,
      docsSyncService as never,
      config as never,
      xai as never,
    );
  });

  it('returns empty status when no connection', async () => {
    connectionRepo.findOneBy.mockResolvedValue(null);
    const status = await service.getConnection(1);
    expect(status.configured).toBe(false);
    expect(status.hasKey).toBe(false);
    expect(status).not.toHaveProperty('encryptedApiKey');
    expect(status).not.toHaveProperty('apiKey');
  });

  it('encrypts API key and never returns it', async () => {
    connectionRepo.findOneBy.mockResolvedValue(null);
    connectionRepo.save.mockImplementation(async (row) => ({
      ...row,
      id: 1,
      updatedAt: new Date('2026-12-07T12:00:00.000Z'),
    }));

    const status = await service.upsertConnection(7, {
      apiKey: 'xai_secret_key_value',
    });

    expect(status.hasKey).toBe(true);
    expect(status.apiKeyLastFour).toBe('alue');
    expect(status).not.toHaveProperty('encryptedApiKey');
    expect(connectionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 7,
        provider: 'XAI',
        encryptedApiKey: expect.stringMatching(/^v1:/),
        apiKeyLastFour: 'alue',
      }),
    );
  });

  it('deletes own connection', async () => {
    connectionRepo.findOneBy.mockResolvedValue({
      id: 1,
      userId: 7,
      encryptedApiKey: 'v1:x',
    });
    const status = await service.deleteConnection(7);
    expect(connectionRepo.remove).toHaveBeenCalled();
    expect(status.configured).toBe(false);
  });

  it('delete throws when missing', async () => {
    connectionRepo.findOneBy.mockResolvedValue(null);
    await expect(service.deleteConnection(7)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('suggest without key → 400', async () => {
    featuresService.findById.mockResolvedValue({
      id: 1,
      projectId: 1,
      title: 'Auth',
      problem: 'Need login',
      riskTier: 'P1',
      processTrack: 'RFC',
    });
    connectionRepo.findOneBy.mockResolvedValue(null);
    config.get.mockImplementation((name: string) =>
      name === 'DOCS_SYNC_ENCRYPTION_KEY' ? KEY : undefined,
    );
    await expect(service.suggestScouting(1, 7)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('suggest falls back to XAI_API_KEY env when no Settings row', async () => {
    featuresService.findById.mockResolvedValue({
      id: 1,
      projectId: 1,
      title: 'Auth',
      problem: 'Need login',
      riskTier: 'P1',
      processTrack: 'RFC',
    });
    scoutingService.listForFeature.mockResolvedValue([]);
    connectionRepo.findOneBy.mockResolvedValue(null);
    config.get.mockImplementation((name: string) => {
      if (name === 'DOCS_SYNC_ENCRYPTION_KEY') return KEY;
      if (name === 'XAI_API_KEY') return 'xai_env_fallback_key';
      return undefined;
    });
    vi.mocked(xai.completeJson).mockResolvedValue(
      JSON.stringify({
        suggestions: [
          {
            question: 'Env key works?',
            currentState: 'Unknown',
            expected: 'Yes',
          },
        ],
      }),
    );
    const result = await service.suggestScouting(1, 7);
    expect(result.suggestions).toHaveLength(1);
    expect(xai.completeJson).toHaveBeenCalledWith(
      'xai_env_fallback_key',
      expect.any(String),
      expect.any(String),
    );
  });

  it('sanitizeApiKey strips Bearer and quotes', () => {
    expect(sanitizeApiKey('  Bearer abcdefgh  ')).toBe('abcdefgh');
    expect(sanitizeApiKey('"xai-secret"')).toBe('xai-secret');
  });

  it('sanitizeApiKey rejects Unicode arrows from copied UI text', () => {
    expect(() =>
      sanitizeApiKey('Settings → AI assistant xai-secret'),
    ).toThrow(BadRequestException);
  });

  it('suggest returns parsed drafts from mocked xAI', async () => {
    featuresService.findById.mockResolvedValue({
      id: 1,
      projectId: 1,
      title: 'Auth',
      problem: 'Need login',
      riskTier: 'P1',
      processTrack: 'RFC',
    });
    featuresRepo.find.mockResolvedValue([
      {
        id: 9,
        projectId: 2,
        title: 'Peer login',
        problem: 'Users cannot sign in',
        currentStage: 'SCOUTING',
        riskTier: 'P1',
        processTrack: 'RFC',
      },
    ]);
    scoutingService.listForFeature.mockResolvedValue([]);
    connectionRepo.findOneBy.mockResolvedValue({
      userId: 7,
      encryptedApiKey: encryptToken('xai_test_key_xxxx', KEY),
      apiKeyLastFour: 'xxxx',
    });
    vi.mocked(xai.completeJson).mockResolvedValue(
      JSON.stringify({
        suggestions: [
          {
            question: 'Who owns login UX?',
            currentState: 'Unknown',
            expected: 'Designer drafts; PO accepts',
          },
        ],
      }),
    );

    const result = await service.suggestScouting(1, 7);
    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0]?.question).toBe('Who owns login UX?');
    expect(result.referencesUsed?.[0]?.title).toBe('Peer login');
    expect(scoutingService.create).not.toHaveBeenCalled();
  });

  it('suggestFields returns drafts using peer Features (RFC 0044)', async () => {
    connectionRepo.findOneBy.mockResolvedValue({
      userId: 7,
      encryptedApiKey: encryptToken('xai_test_key_xxxx', KEY),
      apiKeyLastFour: 'xxxx',
    });
    featuresRepo.find.mockResolvedValue([
      {
        id: 9,
        projectId: 2,
        title: 'Checkout',
        problem: 'Cart never syncs',
        currentStage: 'RFC',
        riskTier: 'P2',
        processTrack: 'RFC',
      },
    ]);
    vi.mocked(xai.completeJson).mockResolvedValue(
      JSON.stringify({
        suggestions: {
          title: 'Cart sync for guests',
          problem: 'Guest carts disappear between devices.',
        },
      }),
    );

    const result = await service.suggestFields(7, {
      targetProjectId: 1,
      section: 'new-feature',
      fields: { title: '', problem: 'cart' },
    });

    expect(result.suggestions.title).toContain('Cart');
    expect(result.referencesUsed[0]?.id).toBe(9);
    expect(docsSyncService.requireProjectEntity).toHaveBeenCalledWith(1);
  });

  it('suggestFields feature-define-help uses PO coach prompt', async () => {
    connectionRepo.findOneBy.mockResolvedValue({
      userId: 7,
      encryptedApiKey: encryptToken('xai_test_key_xxxx', KEY),
      apiKeyLastFour: 'xxxx',
    });
    featuresRepo.find.mockResolvedValue([]);
    vi.mocked(xai.completeJson).mockResolvedValue(
      JSON.stringify({
        suggestions: {
          title: 'Guest cart sync',
          problem: 'Shoppers lose carts across devices.',
          poNotes: 'Unblocks checkout completion for guests.',
        },
      }),
    );

    const result = await service.suggestFields(7, {
      targetProjectId: 1,
      section: 'feature-define-help',
      fields: { title: '', problem: '', poNotes: '' },
    });

    expect(result.suggestions.title).toBe('Guest cart sync');
    expect(result.suggestions.poNotes).toMatch(/checkout/i);
    expect(xai.completeJson).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringMatching(/Product Owner coach/i),
      expect.stringMatching(/stuck/i),
    );
  });

  it('apply creates INVESTIGATING scouting rows', async () => {
    featuresService.findById.mockResolvedValue({ id: 1 });
    scoutingService.create.mockResolvedValue({
      id: 9,
      featureId: 1,
      question: 'Q?',
      currentState: 'A',
      expected: 'B',
      decision: '',
      status: 'INVESTIGATING',
      createdAt: '2026-12-07T12:00:00.000Z',
      updatedAt: '2026-12-07T12:00:00.000Z',
    });

    const result = await service.applyScouting(
      1,
      { id: 7, email: 'd@x.com', role: 'DEVELOPER' },
      [{ question: 'Q?', currentState: 'A', expected: 'B' }],
    );

    expect(result.added).toBe(1);
    expect(scoutingService.create).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        question: 'Q?',
        status: 'INVESTIGATING',
        decision: '',
      }),
      'DEVELOPER',
    );
  });
});
