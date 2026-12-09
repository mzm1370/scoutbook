# RFC 0042 — Similar Project Import

Status: Accepted  
Date: 2026-12  
Depends on: [0000-charter](./0000-charter.md),
[0002-feature-record](./0002-feature-record.md),
[0003-scouting-entries](./0003-scouting-entries.md),
[0015-github-docs-sync](./0015-github-docs-sync.md)

## Summary

Any authenticated user may **analyze** a GitHub repo by URL (metadata + root
Contents heuristics). A **PO** may **Apply** the preview to create one Feature
and selected `INVESTIGATING` scouting rows. No similarity search, clone, or LLM.

## Motivation

Brownfield teams need a fast baseline scouting table. Manual Feature + scouting
from scratch is slow; Docs Sync already has a GitHub credential we can reuse
for private reads.

## Detailed design

### Locked decisions

| Topic | Choice |
|---|---|
| Entry | Paste URL / `owner/repo` only |
| Auth | Public no token; else Docs Sync access token |
| Extract | Repo API + root tree + optional `package.json` / workspace / turbo / nx / workflows |
| Guidance | Heuristic `poNotes` / `developerNotes` / `qaNotes` (≤300) |
| Apply | PO creates Feature + scouting; advance IDEA→SCOUTING |

### API (JWT)

| Method | Path | Who |
|---|---|---|
| `POST` | `/project-import/analyze` | auth — `{ repoUrl }` → `ImportPreview` |
| `POST` | `/project-import/apply` | PO — selection → `{ feature, added, rows }` |

Analyze never writes DB. Apply uses `FeaturesService.create`,
`advanceStage(..., SCOUTING)`, then `ScoutingService.create` per selected row.

### Types

`ImportPreview`: `owner`, `repo`, `repoUrl`, `defaultBranch`, `description`,
`suggestedTitle`, `suggestedProblem`, `suggestedRiskTier`, `suggestedProcessTrack`,
`poNotes`, `developerNotes`, `qaNotes`, `signals[]`, `suggestions[]`.

### Web

`/import` + sidebar. Analyze for all roles; Apply PO-only.

### Out of scope

GitHub search, deep clone, AI analysis, auto inventory upsert, multi-repo.

## Alternatives considered

- Always require Docs Sync token — rejected; public repos should work.  
- Attach to existing Feature only — rejected; brownfield onboarding creates a Feature.  
- LLM guidance — deferred; heuristics keep v1 deterministic and free of API keys.

## Drawbacks

Heuristics are shallow; wrong risk tier is possible — human still edits scouting.

## Effect on dependency graph and tests

New `apps/api/src/project-import/`, types, web route. Unit tests with mocked GH.

## Unresolved questions

None for Accept.

## Acceptance criteria

- [x] Scouting + this RFC  
- [x] Types + analyze + apply API  
- [x] `/import` UI  
- [x] Unit tests; OpenAPI; graphify  
