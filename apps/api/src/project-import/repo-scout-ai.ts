import { BadRequestException } from '@nestjs/common';
import type {
  FeatureProcessTrack,
  ImportPreview,
  ImportStageDrafts,
  ProjectImportSuggestion,
  RiskTier,
} from '@scoutbook/types';

const RISK: RiskTier[] = ['P1', 'P2', 'P3'];
const TRACK: FeatureProcessTrack[] = ['LIGHT', 'RFC'];

export type RepoScoutAiPayload = {
  suggestedTitle?: string;
  suggestedProblem?: string;
  suggestedRiskTier?: string;
  suggestedProcessTrack?: string;
  poNotes?: string;
  developerNotes?: string;
  qaNotes?: string;
  suggestions?: ProjectImportSuggestion[];
  stageDrafts?: ImportStageDrafts;
};

/** Staff-engineer system prompt for Repo Scout merge (RFC 0045). */
export function repoScoutSystemPrompt(): string {
  return [
    'You are a staff software engineer helping Scoutbook (PO/PM/Developer/QA).',
    'Merge signals from similar GitHub repos into ONE Feature baseline.',
    'Be concrete about architecture, stack boundaries, risks, testing, and ops.',
    'No marketing fluff. No code. No invented secrets or credentials.',
    'Return ONLY valid JSON with keys:',
    '{"suggestedTitle":"...","suggestedProblem":"...","suggestedRiskTier":"P1|P2|P3",',
    '"suggestedProcessTrack":"LIGHT|RFC","poNotes":"...","developerNotes":"...","qaNotes":"...",',
    '"suggestions":[{"question":"...","currentState":"...","expected":"..."}],',
    '"stageDrafts":{"rfcSummary":"...","uxHappy":"...","testPlanNotes":"...","implementationSummary":"..."}}',
    'Keep every string short (≤500 chars). At most 6 scouting suggestions.',
  ].join(' ');
}

export function buildRepoScoutUserPrompt(preview: ImportPreview): string {
  const sources = (preview.sources ?? []).map(
    (s) =>
      `- ${s.owner}/${s.repo} (${s.repoUrl})\n  signals: ${s.signals.join('; ') || '(none)'}`,
  );
  return [
    'Heuristic baseline (refine; do not ignore hard signals):',
    `title: ${preview.suggestedTitle}`,
    `problem: ${preview.suggestedProblem}`,
    `risk: ${preview.suggestedRiskTier}`,
    `track: ${preview.suggestedProcessTrack}`,
    `poNotes: ${preview.poNotes}`,
    `developerNotes: ${preview.developerNotes}`,
    `qaNotes: ${preview.qaNotes}`,
    'Sources:',
    sources.join('\n') || '(none)',
    'Existing scouting questions:',
    ...preview.suggestions.map(
      (s) => `- Q: ${s.question} | now: ${s.currentState} | expect: ${s.expected}`,
    ),
    'Produce stronger engineering-focused JSON for one Feature.',
  ].join('\n');
}

export function parseRepoScoutAiJson(raw: string): RepoScoutAiPayload {
  const jsonText = extractJson(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new BadRequestException('AI response was not valid JSON');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BadRequestException('AI response must be a JSON object');
  }
  return parsed as RepoScoutAiPayload;
}

export function mergeRepoScoutAi(
  base: ImportPreview,
  ai: RepoScoutAiPayload,
): ImportPreview {
  const suggestions = normalizeSuggestions(ai.suggestions);
  const stageDrafts = clipStageDrafts(ai.stageDrafts);
  return {
    ...base,
    suggestedTitle: clip(
      ai.suggestedTitle ?? base.suggestedTitle,
      200,
      base.suggestedTitle,
    ),
    suggestedProblem: clip(
      ai.suggestedProblem ?? base.suggestedProblem,
      500,
      base.suggestedProblem,
    ),
    suggestedRiskTier: asRisk(ai.suggestedRiskTier) ?? base.suggestedRiskTier,
    suggestedProcessTrack:
      asTrack(ai.suggestedProcessTrack) ?? base.suggestedProcessTrack,
    poNotes: clip(ai.poNotes ?? base.poNotes, 500, base.poNotes),
    developerNotes: clip(
      ai.developerNotes ?? base.developerNotes,
      500,
      base.developerNotes,
    ),
    qaNotes: clip(ai.qaNotes ?? base.qaNotes, 500, base.qaNotes),
    suggestions: suggestions.length ? suggestions : base.suggestions,
    stageDrafts: stageDrafts ?? base.stageDrafts,
    aiEnhanced: true,
  };
}

function normalizeSuggestions(
  rows: ProjectImportSuggestion[] | undefined,
): ProjectImportSuggestion[] {
  if (!Array.isArray(rows)) return [];
  const out: ProjectImportSuggestion[] = [];
  for (const row of rows.slice(0, 6)) {
    if (!row || typeof row !== 'object') continue;
    const question = String(row.question ?? '').trim().slice(0, 200);
    const currentState = String(row.currentState ?? '').trim().slice(0, 300);
    const expected = String(row.expected ?? '').trim().slice(0, 300);
    if (question.length < 2 || !currentState || !expected) continue;
    out.push({ question, currentState, expected });
  }
  return out;
}

function clipStageDrafts(
  drafts: ImportStageDrafts | undefined,
): ImportStageDrafts | undefined {
  if (!drafts || typeof drafts !== 'object') return undefined;
  const out: ImportStageDrafts = {};
  if (typeof drafts.rfcSummary === 'string' && drafts.rfcSummary.trim()) {
    out.rfcSummary = drafts.rfcSummary.trim().slice(0, 500);
  }
  if (typeof drafts.uxHappy === 'string' && drafts.uxHappy.trim()) {
    out.uxHappy = drafts.uxHappy.trim().slice(0, 500);
  }
  if (typeof drafts.testPlanNotes === 'string' && drafts.testPlanNotes.trim()) {
    out.testPlanNotes = drafts.testPlanNotes.trim().slice(0, 500);
  }
  if (
    typeof drafts.implementationSummary === 'string' &&
    drafts.implementationSummary.trim()
  ) {
    out.implementationSummary = drafts.implementationSummary
      .trim()
      .slice(0, 500);
  }
  return Object.keys(out).length ? out : undefined;
}

function clip(value: string, max: number, fallback: string): string {
  const trimmed = value.trim().slice(0, max);
  return trimmed || fallback;
}

function asRisk(value: string | undefined): RiskTier | undefined {
  if (!value) return undefined;
  const v = value.trim().toUpperCase();
  return RISK.includes(v as RiskTier) ? (v as RiskTier) : undefined;
}

function asTrack(value: string | undefined): FeatureProcessTrack | undefined {
  if (!value) return undefined;
  const v = value.trim().toUpperCase();
  return TRACK.includes(v as FeatureProcessTrack)
    ? (v as FeatureProcessTrack)
    : undefined;
}

function extractJson(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return trimmed;
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const start = trimmed.indexOf('{');
  if (start === -1) return trimmed;
  return trimmed.slice(start);
}
