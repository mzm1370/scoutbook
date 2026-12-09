import { describe, expect, it } from 'vitest';
import { buildImportPreview } from '@api/project-import/heuristics.js';

describe('buildImportPreview (RFC 0042)', () => {
  it('flags monorepo + turbo and suggests RFC track', () => {
    const preview = buildImportPreview({
      owner: 'acme',
      repo: 'platform',
      repoUrl: 'https://github.com/acme/platform',
      meta: {
        description: 'Internal platform',
        default_branch: 'main',
        language: 'TypeScript',
        topics: ['monorepo'],
      },
      rootNames: [
        'apps',
        'packages',
        'turbo.json',
        'package.json',
        'pnpm-workspace.yaml',
        'vitest.config.ts',
        '.github',
      ],
      packageJsonText: JSON.stringify({
        name: 'platform',
        scripts: { test: 'vitest' },
      }),
      usedDocsSyncToken: false,
    });

    expect(preview.suggestedProcessTrack).toBe('RFC');
    expect(preview.signals.some((s) => s.includes('Turborepo'))).toBe(true);
    expect(preview.suggestions.length).toBeGreaterThan(0);
    expect(preview.suggestions.length).toBeLessThanOrEqual(8);
    expect(preview.qaNotes.toLowerCase()).toContain('test');
  });

  it('suggests P1 when auth/payment hints appear', () => {
    const preview = buildImportPreview({
      owner: 'acme',
      repo: 'auth-service',
      repoUrl: 'https://github.com/acme/auth-service',
      meta: {
        description: 'OAuth login and payments',
        language: 'TypeScript',
        topics: ['auth'],
      },
      rootNames: ['src', 'package.json'],
      packageJsonText: null,
      usedDocsSyncToken: true,
    });

    expect(preview.suggestedRiskTier).toBe('P1');
    expect(preview.usedDocsSyncToken).toBe(true);
  });
});
