# Multi-repo Projects — Scouting

Feature: Multi-repo Projects  
Status: Ready  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| How many GitHub repos can Docs Sync target? | One singleton `GithubConnection` | Many | One **Project** per repo (name + credentials) | Ready |
| How do Features relate to a repo? | Global Features | Owned by a Project | `Feature.projectId` required; list/board/graph filter by active project | Ready |
| Credentials per repo? | One shared workspace token | Per project | Per-project PAT or GitHub App (RFC 0015/0031 fields) | Ready |
| Multi-org / membership? | One team | Still one team | Multi-**repo** only; multi-org deferred | Ready |
| Cross-project relations? | N/A | Same project only | BLOCKS edges must stay within one Project | Ready |
| Sync scope? | All Features → one repo | Per project | `POST /projects/:id/sync` writes only that project's Features | Ready |

## Current state

Settings stores a single encrypted GitHub connection. Sync generates docs for
every Feature. Import Apply creates a Feature with no project link.

## Expected

- Settings → Projects: add / edit / sync / delete (PO)
- Active project switcher; Features and import Apply require a project
- Existing singleton migrates to Project named "Default"

## Link to process

Supports Part 12 (Brownfield) and charter Docs Sync across multiple target repos.
