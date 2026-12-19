# RFC 0047 — Access Management (menu matrix)

Status: Accepted  
Date: 2026-12  
Depends on: [0019-casl-permissions](./0019-casl-permissions.md),
[0046-admin-pending-users](./0046-admin-pending-users.md)

## Summary

Admin configures **sidebar menus** and **feature abilities** (CASL) per
non-Admin role. New System nav **Access**. **ADMIN** sidebar shows
**System only** (Users, Settings, Access) — hide Overview, Delivery,
Process, Quality. Admin CASL ops abilities stay fixed.

## Locked decisions

| Topic | Choice |
|---|---|
| Scope | Menus + feature ability matrix (not Admin ops subjects) |
| Matrix roles | PO, PM, DEVELOPER, QA, DESIGNER, TECH_LEAD |
| Admin | System menus only; fixed manage Project/DocsSync/User/AccessPolicy |
| Feature keys | create/advance/update Feature, manage Raci/relations/inventory, accept Rfc, update StageArtifacts |
| Subject | `AccessPolicy` — ADMIN `manage` |

## Menu keys

`home`, `board`, `features`, `features.new`, `import`, `lifecycle`,
`graph`, `decisions`, `ambiguity`, `inventory`  
Plus Admin-only (not in matrix): `users`, `settings`, `access`.

## Defaults

All matrix keys `true` for every matrix role except `features.new` → `true`
only for `PO`.

## API

| Method | Path | Who |
|---|---|---|
| `GET` | `/access/menus` | any auth — menus for current role |
| `GET` | `/access/matrix` | ADMIN |
| `PUT` | `/access/matrix` | ADMIN — body `{ matrix, abilityMatrix }` |

## Data

Singleton `AccessPolicy` (`id=1`): `menusJson` + `abilitiesJson`.

## Out of scope

Per-user overrides, editing CASL action matrix, multi-org.

## Acceptance criteria

- [x] Scouting + this RFC; AGENTS
- [x] Entity/API/CASL; seed defaults; Admin nav System-only
- [x] Access page + sidebar filter
- [x] Tests, OpenAPI, graphify
