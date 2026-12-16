# RFC 0045 — Repo Scout (multi-repo AI)

Status: Accepted  
Date: 2026-12  
Depends on: [0000-charter](./0000-charter.md),
[0041-ai-api-key-participation](./0041-ai-api-key-participation.md),
[0042-similar-project-import](./0042-similar-project-import.md),
[0043-multi-repo-projects](./0043-multi-repo-projects.md),
[0044-cross-project-ai-suggest](./0044-cross-project-ai-suggest.md)

## Summary

Rename **Import project** to **Repo Scout**. Users paste **1–5** similar GitHub
repos; Scoutbook merges GitHub heuristics and (when a Grok key exists) a
**staff-engineer** AI pass into one preview. **PO Apply** creates **one** Feature
+ scouting in the active Settings Project. Later-stage text is **HITL drafts**
only — no silent writes to RFC/UX/test-plan/implementation panels.

## Motivation

Brownfield teams learn from several peer products, not one URL. Heuristics alone
are shallow; engineering-grade notes (stack boundaries, risks, test obligations)
need AI while keeping humans in control of every stage Save.

## Locked decisions

| Topic | Choice |
|---|---|
| Name | Repo Scout (route `/import`) |
| Inputs | `repoUrls[]` max 5; single `repoUrl` still accepted |
| Output | One Feature (repos = research sources) |
| Analyze | Heuristics per repo always; AI merge when user has Grok key |
| AI persona | Staff engineer — architecture, stack, risk, testing, ops |
| Apply | Feature + selected scouting (unchanged write path) |
| Stage drafts | Preview + optional session handoff; panel Save required |
| HITL | No auto-advance past Scouting; no code gen |

## API (JWT)

| Method | Path | Who |
|---|---|---|
| `POST` | `/project-import/analyze` | auth — `{ repoUrl? \| repoUrls[] }` → `ImportPreview` |
| `POST` | `/project-import/apply` | PO — Feature + scouting; may echo `stageDrafts` |

### ImportPreview additions

```
sources: { owner, repo, repoUrl, signals[] }[]
stageDrafts?: {
  rfcSummary?, uxHappy?, testPlanNotes?, implementationSummary?
}
aiEnhanced?: boolean
```

Primary `owner`/`repo`/`signals` remain the first source (compat).

## Web

- Multi-URL add/remove; Analyze; Enhance (0044) still available
- Preview groups Sources / Feature / Scouting / Stage drafts
- After Apply, stash `stageDrafts` in `sessionStorage` for Feature detail banners

## Out of scope

Deep clone, GitHub similarity search, auto-Save all panels, code generation,
auto-advance past Scouting.

## Acceptance criteria

- [x] Scouting + this RFC; AGENTS note
- [x] Multi-URL analyze + engineering AI merge + degrade without key
- [x] Repo Scout rename; multi-URL UI; stage-draft preview + Apply handoff
- [x] Tests, OpenAPI, graphify
