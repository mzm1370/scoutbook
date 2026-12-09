import type {
  FeatureProcessTrack,
  ImportPreview,
  ProjectImportSuggestion,
  RiskTier,
} from '@scoutbook/types';

export type GhContentItem = {
  name: string;
  type: string;
  path?: string;
};

export type GhRepoMeta = {
  full_name?: string;
  description?: string | null;
  default_branch?: string;
  language?: string | null;
  topics?: string[];
  private?: boolean;
};

export type HeuristicInput = {
  owner: string;
  repo: string;
  repoUrl: string;
  meta: GhRepoMeta;
  rootNames: string[];
  packageJsonText?: string | null;
  usedDocsSyncToken: boolean;
};

const P1_HINTS = [
  'auth',
  'payment',
  'billing',
  'security',
  'oauth',
  'crypto',
  'wallet',
];

const TEST_FILES = [
  'vitest.config.ts',
  'vitest.config.js',
  'vitest.config.mts',
  'jest.config.js',
  'jest.config.ts',
  'playwright.config.ts',
  'playwright.config.js',
  'cypress.config.ts',
  'cypress.config.js',
];

export function buildImportPreview(input: HeuristicInput): ImportPreview {
  const root = new Set(input.rootNames.map((n) => n.toLowerCase()));
  const signals: string[] = [];
  const topics = input.meta.topics ?? [];
  const language = input.meta.language ?? 'unknown';

  signals.push(`Language: ${language}`);
  if (topics.length) signals.push(`Topics: ${topics.slice(0, 6).join(', ')}`);
  if (input.meta.private) signals.push('Private repository');

  const hasTurbo = root.has('turbo.json');
  const hasNx = root.has('nx.json');
  const hasPnpmWs = root.has('pnpm-workspace.yaml');
  const hasPackage = root.has('package.json');
  const hasWorkflows = root.has('.github');
  const hasApps = root.has('apps');
  const hasPackages = root.has('packages');
  const testTooling = TEST_FILES.filter((f) => root.has(f.toLowerCase()));

  if (hasTurbo) signals.push('Turborepo (turbo.json)');
  if (hasNx) signals.push('Nx (nx.json)');
  if (hasPnpmWs) signals.push('pnpm workspaces');
  if (hasApps || hasPackages) signals.push('Monorepo layout (apps/packages)');
  if (testTooling.length) {
    signals.push(`Test configs: ${testTooling.join(', ')}`);
  }
  if (hasWorkflows) signals.push('GitHub Actions folder present');

  let workspaceHint = '';
  if (input.packageJsonText) {
    try {
      const pkg = JSON.parse(input.packageJsonText) as {
        name?: string;
        workspaces?: unknown;
        scripts?: Record<string, string>;
      };
      if (pkg.workspaces) signals.push('package.json workspaces');
      const scripts = Object.keys(pkg.scripts ?? {});
      if (scripts.some((s) => /test|e2e|vitest|jest|playwright/i.test(s))) {
        signals.push('package.json has test scripts');
      }
      workspaceHint = pkg.name ? `Package name: ${pkg.name}` : '';
    } catch {
      signals.push('package.json present but not valid JSON');
    }
  } else if (hasPackage) {
    signals.push('package.json at repo root');
  }

  const blob = [
    input.repo,
    input.meta.description ?? '',
    ...topics,
    ...input.rootNames,
  ]
    .join(' ')
    .toLowerCase();
  const looksP1 = P1_HINTS.some((h) => blob.includes(h));
  const suggestedRiskTier: RiskTier = looksP1 ? 'P1' : 'P2';
  const monorepo = hasTurbo || hasNx || hasPnpmWs || hasApps || hasPackages;
  const suggestedProcessTrack: FeatureProcessTrack = monorepo ? 'RFC' : 'LIGHT';

  const description = (input.meta.description ?? '').trim() || 'No description';
  const suggestedTitle = truncate(
    `Brownfield: ${input.owner}/${input.repo}`,
    200,
  );
  const suggestedProblem = truncate(
    `Onboard ${input.owner}/${input.repo} (${language}) into Scoutbook process. ${description}`,
    500,
  );

  const poNotes = truncate(
    [
      `Suggested risk ${suggestedRiskTier}; track ${suggestedProcessTrack}.`,
      looksP1
        ? 'Name/topics suggest auth/payment/security — confirm P1 inventory.'
        : 'Default P2 until shared surface is confirmed.',
      workspaceHint,
    ]
      .filter(Boolean)
      .join(' '),
    300,
  );

  const developerNotes = truncate(
    monorepo
      ? 'Monorepo signals found — map package boundaries and shared contracts before Implementation.'
      : hasPackage
        ? 'Single-package Node layout likely — confirm modules and public API surface.'
        : 'Confirm stack and folder ownership; root had limited JS monorepo markers.',
    300,
  );

  const qaNotes = truncate(
    testTooling.length || signals.some((s) => s.includes('test scripts'))
      ? 'Test tooling detected — seed Unit/Integration/E2E obligations and P1 always-run candidates.'
      : 'No obvious test config at root — Decision Required: how is regression covered today?',
    300,
  );

  const suggestions = buildSuggestions({
    owner: input.owner,
    repo: input.repo,
    language,
    monorepo,
    hasWorkflows,
    testTooling: testTooling.length > 0,
    suggestedRiskTier,
    suggestedProcessTrack,
  });

  return {
    owner: input.owner,
    repo: input.repo,
    repoUrl: input.repoUrl,
    defaultBranch: input.meta.default_branch || 'main',
    description,
    suggestedTitle,
    suggestedProblem,
    suggestedRiskTier,
    suggestedProcessTrack,
    poNotes,
    developerNotes,
    qaNotes,
    signals,
    suggestions,
    usedDocsSyncToken: input.usedDocsSyncToken,
  };
}

function buildSuggestions(input: {
  owner: string;
  repo: string;
  language: string;
  monorepo: boolean;
  hasWorkflows: boolean;
  testTooling: boolean;
  suggestedRiskTier: RiskTier;
  suggestedProcessTrack: FeatureProcessTrack;
}): ProjectImportSuggestion[] {
  const rows: ProjectImportSuggestion[] = [
    {
      question: 'What is the primary user-facing product of this repo?',
      currentState: `GitHub ${input.owner}/${input.repo} (${input.language})`,
      expected: 'One sentence product scope agreed by PO',
    },
    {
      question: 'What risk tier and process track should Scoutbook use?',
      currentState: `Heuristic ${input.suggestedRiskTier} / ${input.suggestedProcessTrack}`,
      expected: 'PO/PM confirm Light vs RFC and P1–P3',
    },
    {
      question: 'Where are package / module boundaries?',
      currentState: input.monorepo
        ? 'Monorepo markers present'
        : 'Boundaries unclear from root listing',
      expected: 'Written map of shared vs app packages',
    },
    {
      question: 'How is CI and targeted testing organized?',
      currentState: input.hasWorkflows
        ? '.github present'
        : 'No .github folder at root',
      expected: 'Inventory of always-run vs affected suites',
    },
    {
      question: 'What automated tests exist today?',
      currentState: input.testTooling
        ? 'Test config files at root'
        : 'No root test config detected',
      expected: 'Unit / Integration / E2E ownership named',
    },
    {
      question: 'Who owns Docs Sync / release docs for this codebase?',
      currentState: 'Unknown',
      expected: 'PO or Tech Lead named for docs PR review',
    },
  ];
  return rows.slice(0, 8);
}

function truncate(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}
