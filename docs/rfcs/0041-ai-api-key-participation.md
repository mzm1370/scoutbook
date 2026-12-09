# RFC 0041 — AI API Key Participation

Status: Accepted  
Date: 2026-12  
Depends on: [0000-charter](./0000-charter.md),
[0003-scouting-entries](./0003-scouting-entries.md),
[0015-github-docs-sync](./0015-github-docs-sync.md)

## Summary

Each authenticated user may store an encrypted **SpaceXSI (xAI)** API key and
invoke **scouting suggestions** on a Feature. AI returns draft rows only;
explicit **Apply** creates `INVESTIGATING` scouting entries. No code generation.

## Motivation

Charter long-term goal is AI-assisted work from structured records. Teams still
type scouting by hand. A secure per-user key plus human-reviewed suggestions
cuts ceremony without auto-advancing stages or inventing decisions.

## Detailed design

### Locked decisions

| Topic | Choice |
|---|---|
| Provider | SpaceXSI only — `https://api.x.ai/v1`, model `grok-4.7` |
| Key scope | Per-user (`userId` UNIQUE) |
| AI role | Process artifacts only |
| HITL | Suggest = no DB write; Apply = create scouting rows |
| Encryption | Reuse AES-256-GCM + `DOCS_SYNC_ENCRYPTION_KEY` |

### Data model

```
AiConnection
  id                 INT PK
  userId             INT UNIQUE → User.id
  provider           ENUM('XAI') NOT NULL DEFAULT 'XAI'
  encryptedApiKey    TEXT NOT NULL
  apiKeyLastFour     CHAR(4) NOT NULL
  updatedAt          DATETIME
```

Never return `encryptedApiKey` or plaintext. Status: `hasKey`, `apiKeyLastFour`, `provider`.

### API (JWT)

| Method | Path | Who | Purpose |
|---|---|---|---|
| `GET` | `/ai/connection` | auth | Status (no secret) |
| `PUT` | `/ai/connection` | auth | `{ apiKey }` encrypt upsert own row |
| `DELETE` | `/ai/connection` | auth | Delete own connection |
| `POST` | `/features/:id/ai/suggest-scouting` | auth | Call xAI; return ≤5 drafts; no DB write |
| `POST` | `/features/:id/ai/apply-scouting` | auth | Body suggestions → create `INVESTIGATING` entries |

Missing encryption env or key → `400` with clear message.  
Suggest prompt: Feature title, description, existing scouting questions; JSON only.  
Apply uses same field limits as scouting create; skips RACI letter ACL for
machine-assisted seed? **No** — call `ScoutingService.create` so RACI ACL still
applies when a matching step exists.

### CASL

No PO-only gate. Service scopes by JWT `userId`. Optional subject `AiConnection`
with `manage` for all roles if UI checks ability.

### Web

- Settings: AI assistant card (all roles) — save / clear key, last-four status  
- Feature scouting panel: Suggest with AI → select → Apply; link to Settings if no key  

### Out of scope

- Multi-provider UI  
- Org / workspace shared keys  
- RFC / RACI / test-plan auto-draft  
- Code generation / streaming chat  
- Auto-upsert Feature test-health from CI  

## Alternatives considered

- Workspace-wide key like Docs Sync — rejected; API keys are personal billing.  
- Auto-save suggestions into scouting — rejected; violates human-in-the-loop.  
- OpenAI/Anthropic multi-provider — deferred; SpaceXSI is the v1 default.

## Drawbacks

- Depends on external xAI availability and user-supplied keys.  
- Reuses `DOCS_SYNC_ENCRYPTION_KEY` name (ops clarity vs new env).  

## Effect on dependency graph and tests

Touches `@scoutbook/types`, new `apps/api/src/ai/`, Settings + scouting panel.
Unit tests with mocked xAI fetch.

## Unresolved questions

None for Accept.

## Acceptance criteria

- [x] Scouting + this RFC  
- [x] Types + entity + connection CRUD  
- [x] Suggest + apply scouting endpoints  
- [x] Settings + scouting UI  
- [x] Unit tests; OpenAPI; graphify  
