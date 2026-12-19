# RFC 0048 — User → Project access

Status: Accepted  
Date: 2026-12  
Depends on: [0043-multi-repo-projects](./0043-multi-repo-projects.md),
[0047-access-management-menus](./0047-access-management-menus.md)

## Summary

Admin assigns **which Projects each non-Admin user can see** under Access →
**Projects**. Default remains **all projects** until Admin restricts. **ADMIN**
always sees every project. Enforced on `GET /projects` and project-scoped
feature access.

## Locked decisions

| Topic | Choice |
|---|---|
| Default | All projects until Admin restricts (no rows = full access) |
| Admin | Always all; not in the editor matrix |
| UI | Access submenu **Projects** — pick user, toggle projects |
| Enforce | Filter `GET /projects`; 403 on project/feature without access |
| Out of scope | Per-project roles, multi-org, credential ACL changes |

## Data

Table `user_project_access`:

- `userId`, `projectId` (composite PK), `allowed` boolean
- **Read:** no rows for user → all projects allowed; any rows → only
  `allowed=true`
- **Save:** replace that user’s rows with the full toggle set for all projects

## API

| Method | Path | Who |
|---|---|---|
| `GET` | `/access/projects` | ADMIN — users, projects, matrix |
| `PUT` | `/access/projects` | ADMIN — `{ userId, projectIds }` allowed set |
| `GET` | `/projects` | auth — filtered (Admin unfiltered) |

CASL: `AccessPolicy` manage for Admin matrix routes.

## Acceptance criteria

- [x] Scouting + this RFC; AGENTS
- [x] Entity/API; filter list + assert on project-scoped reads
- [x] Access → Projects UI
- [x] Tests, OpenAPI, graphify
