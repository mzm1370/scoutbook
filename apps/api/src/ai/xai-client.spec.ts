import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  fetchXaiChatClient,
  parseFieldSuggestions,
  parseScoutingSuggestions,
} from '@api/ai/xai-client.js';

describe('parseScoutingSuggestions', () => {
  it('parses wrapped suggestions', () => {
    const rows = parseScoutingSuggestions(
      JSON.stringify({
        suggestions: [
          {
            question: 'Who can deploy?',
            currentState: 'Ad hoc',
            expected: 'PO/PM gate',
          },
        ],
      }),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.question).toBe('Who can deploy?');
  });

  it('parses fenced JSON array', () => {
    const rows = parseScoutingSuggestions(
      '```json\n[{"question":"Risk?","currentState":"Unknown","expected":"P1/P2/P3"}]\n```',
    );
    expect(rows).toHaveLength(1);
  });

  it('rejects invalid JSON', () => {
    expect(() => parseScoutingSuggestions('not json')).toThrow(
      BadRequestException,
    );
  });
});

describe('parseFieldSuggestions', () => {
  it('keeps only allowed keys', () => {
    const out = parseFieldSuggestions(
      JSON.stringify({
        suggestions: {
          title: 'Cart sync',
          problem: 'Guests lose carts',
          junk: 'nope',
        },
      }),
      ['title', 'problem'],
    );
    expect(out).toEqual({
      title: 'Cart sync',
      problem: 'Guests lose carts',
    });
  });
});

describe('fetchXaiChatClient errors', () => {
  it('maps incorrect API key to a clear Settings hint', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        text: async () =>
          JSON.stringify({
            code: 'invalid-argument',
            error: 'Incorrect API key provided. You can obtain an API key from https://console.x.ai.',
          }),
      }),
    );
    await expect(
      fetchXaiChatClient.completeJson('bad', 'sys', 'user'),
    ).rejects.toThrow(/Invalid Grok \(xAI\) API key/);
    vi.unstubAllGlobals();
  });

  it('maps undici fetch failed to a clear network hint', async () => {
    const err = new TypeError('fetch failed');
    (err as Error & { cause: Error }).cause = new Error('getaddrinfo ENOTFOUND');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(err));
    await expect(
      fetchXaiChatClient.completeJson('key', 'sys', 'user'),
    ).rejects.toThrow(/Could not reach api\.x\.ai/);
    vi.unstubAllGlobals();
  });

  it('sends low reasoning effort for Suggest latency', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        output_text: '{"suggestions":{"title":"T"}}',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    await fetchXaiChatClient.completeJson('key', 'sys', 'user');
    const body = JSON.parse(
      (fetchMock.mock.calls[0]?.[1] as { body: string }).body,
    ) as { reasoning?: { effort?: string } };
    expect(body.reasoning?.effort).toBe('low');
    vi.unstubAllGlobals();
  });
});
