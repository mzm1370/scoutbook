# RFC 0044 — Cross-project AI field suggestions

Status: Accepted  
Date: 2026-12  
Depends on: [0000-charter](./0000-charter.md),
[0041-ai-api-key-participation](./0041-ai-api-key-participation.md),
[0042-similar-project-import](./0042-similar-project-import.md),
[0043-multi-repo-projects](./0043-multi-repo-projects.md)

## Summary

AI Suggest may use **Features from other Settings Projects** as short examples
when drafting text for New Feature, Import enhance, scouting, and selected
stage fields. Drafts only — human Apply/save. Still SpaceXSI / per-user key.

## Motivation

Teams run several repos in one Scoutbook. Past Features in sibling Projects are
the best examples for “define this Feature like we did there.” Import and blank
textareas should reuse that memory without multi-org complexity.

## Locked decisions

| Topic | Choice |
|---|---|
| Trigger | Opt-in Suggest button (not auto on every keystroke) |
| Context | Up to 12 Features from other Projects (title, problem, stage, risk, track); optional `referenceFeatureIds` |
| HITL | Suggest never writes Feature rows; Apply/save unchanged |
| Sections (MVP) | `new-feature`, `import-enhance`, `feature-define-help`, `scouting` (enrich 0041), `rfc-check`, `implementation-log` |
| Provider | Same as 0041 (`grok-4.7`) |

## API (JWT)

| Method | Path | Who |
|---|---|---|
| `POST` | `/ai/suggest-fields` | auth — body below → drafts |

```
AiSuggestFieldsRequest
  targetProjectId: number
  section: 'new-feature' | 'import-enhance' | 'feature-define-help' | 'scouting' | 'rfc-check' | 'implementation-log'
  fields: Record<string, string>   # current form text
  featureId?: number               # when editing an existing Feature
  referenceFeatureIds?: number[]   # optional peers (any project)
  includeOtherProjects?: boolean   # default true

AiSuggestFieldsResult
  suggestions: Record<string, string>
  referencesUsed: { id, projectId, title }[]
```

`POST /features/:id/ai/suggest-scouting` also injects the same cross-project
context into the prompt (behavior upgrade, same response shape).

## Web

- Shared Suggest control (disabled + link to Settings when no AI key)
- New Feature: Suggest title/problem from other Projects; **Help me define**
  (`feature-define-help`) when stuck — PO-oriented rewrite of title/problem
- Repo Scout: after Analyze, **Enhance** plus **Help me define** (title /
  problem / poNotes); Dev/QA notes stay on Enhance
- Feature panels: Suggest on RFC check summary + implementation summary;
  scouting keeps Suggest/Apply and gets richer context

## Out of scope

Auto-typing on focus, streaming chat, code gen, sync-all, cross-org, rewriting
RACI letters, auto Apply.

## Acceptance criteria

- [x] Scouting + this RFC; AGENTS note
- [x] `/ai/suggest-fields` + scouting context upgrade + unit tests
- [x] Web Suggest on New Feature, Import, rfc-check, implementation-log
- [x] OpenAPI + graphify
- [x] `feature-define-help` + Help me define on New Feature + Repo Scout
