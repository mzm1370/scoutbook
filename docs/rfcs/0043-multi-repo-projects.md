# RFC 0043 — Multi-repo Projects

Status: Accepted  
Date: 2026-12  
Depends on: [0000-charter](./0000-charter.md),
[0002-feature-record](./0002-feature-record.md),
[0015-github-docs-sync](./0015-github-docs-sync.md),
[0031-github-app-docs-sync](./0031-github-app-docs-sync.md)

## Summary

Introduce a **Project** (name + per-repo GitHub credentials). Features belong
to a Project. Settings manages many projects; Docs Sync and list/board/graph
are scoped to the active project. Still one team (not multi-org).

## Motivation

Teams run process for several GitHub repos in one Scoutbook workspace. A
singleton Docs Sync target forces mixing Features or reconfiguring credentials.

## Locked decisions

| Topic | Choice |
|---|---|
| Ownership | Project owns Features (and stage records) |
| Credentials | Per project PAT or GitHub App |
| Sync | `POST /projects/:id/sync` — that project's Features only |
| Relations | Same-project BLOCKS only |
| Migration | Existing `GithubConnection` → Project `"Default"`; Features assigned |

## Data model

Evolve `GithubConnection` into `Project` (add `name`, drop singleton):

```
Project
  id, name (≤80), repoUrl, authMode, encryptedToken, encryptedPrivateKey?,
  githubAppId?, githubInstallationId?, tokenLastFour, updatedByUserId,
  createdAt, updatedAt, lastSyncAt?, lastPrUrl?

Feature.projectId INT NOT NULL → Project
```

Delete Project is refused while Features remain.

## API (JWT)

| Method | Path | Who |
|---|---|---|
| `GET` | `/projects` | auth |
| `POST` | `/projects` | PO |
| `GET` | `/projects/:id` | auth |
| `PATCH` | `/projects/:id` | PO — name + credential upsert |
| `DELETE` | `/projects/:id` | PO — blocked if Features exist |
| `POST` | `/projects/:id/sync` | PO |

- `GET /features?projectId=` required (or implied by client).
- `CreateFeatureRequest.projectId` required.
- Project import Apply requires `projectId`.
- Legacy `/docs-sync/connection` and `/docs-sync/sync` become thin adapters to
  the first/default project for one release, then removed from docs.

## CASL

Subject `Project`: PO `manage`; any auth may `read`. Settings uses `manage`
`Project` (DocsSync ability may alias for compatibility).

## Web

- Settings → Projects list (cards) + add/edit/sync/delete
- Active project switcher (`localStorage`); list/board/graph/new/import scoped
- Empty: “Add a project in Settings” before creating Features

## Out of scope

Multi-org membership, cross-project edges, sync-all, auto-create Project from import.

## Alternatives considered

- Multiple sync targets without Feature ownership — rejected; Features would stay mixed.
- Shared credential across repos — rejected; least-privilege and App installs differ per repo.

## Acceptance criteria

- [x] Scouting + this RFC; charter notes multi-repo OK / multi-org not
- [x] Types + Project API + Feature.projectId + scoped sync
- [x] Settings + switcher + filtered surfaces
- [x] Unit tests; OpenAPI; graphify
