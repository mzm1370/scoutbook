# Scoutbook Feature List

This document lists the features currently documented and implemented (or in progress) in the Scoutbook repository, plus proposed features for the next sessions.

## Existing Features (from docs/features/)

| Feature | Scouting | RFC | Notes |
|---|---|---|---|
| affected-ci | Yes | 0035 | Targeted CI based on dependency graph |
| ambiguity-tracking | Yes | 0023 | Tracks Decision Required items |
| authentication | Yes | 0001 | JWT auth |
| casl-permissions | Yes | 0019 | Ability-based permissions |
| codeowners | Yes | 0020 | Ownership mapping |
| decisions-needed | Yes | 0012 | Dashboard for open decisions |
| designer-tech-lead-roles | Yes | 0025 | Extended roles |
| feature-dependency-graph | Yes | 0014 | Package graph for targeting |
| feature-implementation-log | Yes | 0007 | Stage 5 notes |
| feature-kanban-board | Yes | 0011 | Visual stage board |
| feature-process-track | Yes | 0022 | Light vs RFC track |
| feature-raci | Yes | 0006 | Role assignment |
| feature-record | Yes | 0002 | Core Feature entity |
| feature-release-and-bug-triage | Yes | 0010 | Stage 8 |
| feature-review-checklist | Yes | 0009 | Definition of Done |
| feature-rfc-check | Yes | 0005 | When RFC is required |
| feature-rfc-document | Yes | 0016 | RFC editor |
| feature-stage-history | Yes | 0013 | Audit trail |
| feature-stage-transitions | Yes | 0004 | Stage rules |
| feature-test-health | Yes | 0030 | Telemetry |
| feature-test-plan | Yes | 0029 | Test planning |
| feature-testing-checklist | Yes | 0008 | Stage 6 |
| feature-ux-design | Yes | 0028 | Design stage |
| flaky-quarantine | Yes | 0038 | Flaky management |
| flaky-stress-rerun | Yes | 0039 | Stress runner |
| github-actions-ci | Yes | 0034 | Base CI |
| github-app-docs-sync | Yes | 0031 | Docs sync via App |
| github-docs-sync | Yes | 0015 | Sync process docs |
| nightly-full-suite | Yes | 0037 | Safety net |
| p1-always-run-ci | Yes | 0036 | Always-run P1 |
| process-visuals | Yes | 0017 | Diagrams |
| raci-letter-acl | Yes | 0026 | RACI permissions |
| risk-based-test-inventory | Yes | 0018 | P1/P2/P3 |
| scouting-checklist-template | Yes | 0024 | Template |
| scouting-entries | Yes | 0003 | Scouting data model |
| test-health-telemetry | Yes | 0040 | Dashboard |
| test-inventory-ui | Yes | 0027 | UI for inventory |
| turbo-test-task | Yes | 0021 | Turbo test config |
| web-playwright | Yes | 0033 | E2E |
| web-vitest | Yes | 0032 | Unit tests for web |

## Proposed Features for Next Sessions

1. **Similar Project Import / GitHub Search**  
   - Scouting: `docs/features/similar-project-import/scouting.md`  
   - Allows searching GitHub or pasting a repo URL when creating a project.  
   - Provides role-based guidance (PO, Developer, QA) for brownfield onboarding and readiness assessment.  
   - Supports Part 12 of the Targeted Automated Testing process.

2. **AI API Key Participation**  
   - Scouting: `docs/features/ai-api-key-participation/scouting.md`  
   - Connect AI (via user-provided API key) to assist in RFC drafting, scouting, RACI proposals, test ideas, and checklist completion.  
   - Always human-in-the-loop; supports all stages of the feature lifecycle.

## How to Add More

Follow the feature lifecycle in `docs/process/feature-lifecycle.md`:
1. Create `docs/features/<name>/scouting.md`
2. Run RFC check
3. If needed, add `docs/rfcs/NNNN-*.md`
4. Implement in API + Web
5. Update this list
