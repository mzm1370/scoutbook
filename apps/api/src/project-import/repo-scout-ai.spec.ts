import { describe, expect, it } from 'vitest';
import type { ImportPreview } from '@scoutbook/types';
import {
  mergeRepoScoutAi,
  parseRepoScoutAiJson,
} from '@api/project-import/repo-scout-ai.js';

const base: ImportPreview = {
  owner: 'acme',
  repo: 'demo',
  repoUrl: 'https://github.com/acme/demo',
  defaultBranch: 'main',
  description: 'Demo',
  suggestedTitle: 'Brownfield: acme/demo',
  suggestedProblem: 'Need baseline',
  suggestedRiskTier: 'P2',
  suggestedProcessTrack: 'LIGHT',
  poNotes: 'PO',
  developerNotes: 'Dev',
  qaNotes: 'QA',
  signals: ['Language: TypeScript'],
  suggestions: [
    {
      question: 'Scope?',
      currentState: 'Unknown',
      expected: 'Agreed',
    },
  ],
  usedDocsSyncToken: false,
  sources: [
    {
      owner: 'acme',
      repo: 'demo',
      repoUrl: 'https://github.com/acme/demo',
      signals: ['Language: TypeScript'],
    },
  ],
  aiEnhanced: false,
};

describe('repo-scout-ai (RFC 0045)', () => {
  it('parses and merges engineering drafts', () => {
    const raw = JSON.stringify({
      suggestedTitle: 'Auth parity with peers',
      suggestedProblem: 'Session model differs across repos',
      suggestedRiskTier: 'P1',
      suggestedProcessTrack: 'RFC',
      poNotes: 'Decide SSO boundary',
      developerNotes: 'Nest JWT + refresh out of scope',
      qaNotes: 'E2E login happy + invalid',
      suggestions: [
        {
          question: 'Token storage?',
          currentState: 'Mixed',
          expected: 'HttpOnly cookie',
        },
      ],
      stageDrafts: {
        rfcSummary: 'Need short RFC for auth boundary',
        uxHappy: 'User signs in and lands on board',
        testPlanNotes: 'Unit auth service; E2E login',
        implementationSummary: 'JWT login + guards',
      },
    });
    const parsed = parseRepoScoutAiJson(raw);
    const merged = mergeRepoScoutAi(base, parsed);
    expect(merged.aiEnhanced).toBe(true);
    expect(merged.suggestedRiskTier).toBe('P1');
    expect(merged.suggestions[0]?.question).toMatch(/Token/);
    expect(merged.stageDrafts?.rfcSummary).toMatch(/RFC/);
  });
});
