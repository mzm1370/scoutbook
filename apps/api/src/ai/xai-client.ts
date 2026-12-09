import { BadRequestException } from '@nestjs/common';
import type { AiScoutingSuggestion } from '@scoutbook/types';

const XAI_BASE = 'https://api.x.ai/v1';
const XAI_MODEL = 'grok-4.7';
/** Suggest is short JSON — keep reasoning low so nginx/proxy do not time out. */
const XAI_REASONING_EFFORT = 'low';
const XAI_TIMEOUT_MS = 90_000;
const MAX_SUGGESTIONS = 5;

export type XaiChatClient = {
  completeJson(apiKey: string, system: string, user: string): Promise<string>;
};

/** Nest DI token for optional xAI client override (tests). */
export const XAI_CHAT_CLIENT = Symbol('XAI_CHAT_CLIENT');

export const fetchXaiChatClient: XaiChatClient = {
  async completeJson(apiKey, system, user) {
    let res: Response;
    try {
      res = await fetch(`${XAI_BASE}/responses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: XAI_MODEL,
          reasoning: { effort: XAI_REASONING_EFFORT },
          input: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
        signal: AbortSignal.timeout(XAI_TIMEOUT_MS),
      });
    } catch (err) {
      throw new BadRequestException(formatXaiNetworkError(err));
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new BadRequestException(formatXaiError(res.status, body));
    }
    const data = (await res.json()) as {
      output_text?: string;
      output?: Array<{
        content?: Array<{ type?: string; text?: string }>;
      }>;
      choices?: Array<{ message?: { content?: string } }>;
    };
    const fromOutput = data.output
      ?.flatMap((item) => item.content ?? [])
      .map((c) => c.text ?? '')
      .join('')
      .trim();
    const content =
      data.output_text?.trim() ||
      fromOutput ||
      data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new BadRequestException('AI provider returned empty content');
    }
    return content;
  },
};

function formatXaiNetworkError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  const cause =
    err instanceof Error && err.cause instanceof Error
      ? err.cause.message
      : err instanceof Error && err.cause
        ? String(err.cause)
        : '';
  const combined = `${message} ${cause}`.toLowerCase();
  if (
    combined.includes('abort') ||
    combined.includes('timeout') ||
    combined.includes('timed out')
  ) {
    return (
      'AI request timed out. Try again — Suggest uses a short prompt; ' +
      'if this keeps happening, check network access to api.x.ai.'
    );
  }
  if (
    combined.includes('fetch failed') ||
    combined.includes('econnrefused') ||
    combined.includes('enotfound') ||
    combined.includes('cert') ||
    combined.includes('network')
  ) {
    return (
      'Could not reach api.x.ai (network/TLS). Check outbound internet from the API host, then retry Suggest.'
    );
  }
  return `AI provider network error: ${message}${cause ? ` (${cause})` : ''}`;
}

function formatXaiError(status: number, body: string): string {
  const lower = body.toLowerCase();
  if (
    lower.includes('incorrect api key') ||
    lower.includes('invalid api key') ||
    lower.includes('unauthorized')
  ) {
    return (
      'Invalid Grok (xAI) API key. Create a key at https://console.x.ai ' +
      'and paste it in Settings > AI assistant. Cursor keys do not work here.'
    );
  }
  let detail = body.slice(0, 200);
  try {
    const parsed = JSON.parse(body) as { error?: string; message?: string };
    detail = parsed.error || parsed.message || detail;
  } catch {
    // keep raw slice
  }
  return `AI provider error (${status}): ${detail}`;
}

export function parseScoutingSuggestions(
  raw: string,
): AiScoutingSuggestion[] {
  const jsonText = extractJson(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new BadRequestException('AI response was not valid JSON');
  }
  const list = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as { suggestions?: unknown }).suggestions)
      ? (parsed as { suggestions: unknown[] }).suggestions
      : null;
  if (!list) {
    throw new BadRequestException(
      'AI response must be a JSON array or { suggestions: [] }',
    );
  }
  const out: AiScoutingSuggestion[] = [];
  for (const item of list.slice(0, MAX_SUGGESTIONS)) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const question = String(row.question ?? '').trim().slice(0, 200);
    const currentState = String(row.currentState ?? '').trim().slice(0, 300);
    const expected = String(row.expected ?? '').trim().slice(0, 300);
    if (question.length < 2 || !currentState || !expected) continue;
    out.push({ question, currentState, expected });
  }
  return out;
}

/** Parse `{ suggestions: { field: text } }` from model output (RFC 0044). */
export function parseFieldSuggestions(
  raw: string,
  allowedKeys: string[],
): Record<string, string> {
  const jsonText = extractJson(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new BadRequestException('AI response was not valid JSON');
  }
  const bag =
    parsed &&
    typeof parsed === 'object' &&
    (parsed as { suggestions?: unknown }).suggestions &&
    typeof (parsed as { suggestions: unknown }).suggestions === 'object' &&
    !Array.isArray((parsed as { suggestions: unknown }).suggestions)
      ? ((parsed as { suggestions: Record<string, unknown> }).suggestions)
      : parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
  if (!bag) {
    throw new BadRequestException(
      'AI response must be { suggestions: { field: string } }',
    );
  }
  const allow = new Set(allowedKeys);
  const out: Record<string, string> = {};
  for (const key of allow) {
    const value = bag[key];
    if (typeof value !== 'string') continue;
    const trimmed = value.trim().slice(0, 500);
    if (trimmed) out[key] = trimmed;
  }
  return out;
}

function extractJson(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return trimmed;
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const startObj = trimmed.indexOf('{');
  const startArr = trimmed.indexOf('[');
  const start =
    startObj === -1
      ? startArr
      : startArr === -1
        ? startObj
        : Math.min(startObj, startArr);
  if (start === -1) return trimmed;
  return trimmed.slice(start);
}

export { XAI_MODEL, MAX_SUGGESTIONS, XAI_REASONING_EFFORT, XAI_TIMEOUT_MS };
