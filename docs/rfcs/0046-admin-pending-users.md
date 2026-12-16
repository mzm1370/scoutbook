# RFC 0046 — Admin role + pending users

Status: Accepted  
Date: 2026-12  
Depends on: [0000-charter](./0000-charter.md),
[0001-authentication](./0001-authentication.md),
[0019-casl-permissions](./0019-casl-permissions.md),
[0025-designer-tech-lead-roles](./0025-designer-tech-lead-roles.md)

## Summary

Add **`ADMIN`** for single-tenant ops: Settings (Projects + Docs Sync) and a
**Users** list to confirm registrations. New accounts are **PENDING** until an
Admin activates them. Seeded bootstrap: `admin@scoutbook.local` / `admin123`.

## Motivation

Open self-register lets anyone in. Teams need one operator to approve accounts
and own Settings without inventing multi-org.

## Locked decisions

| Topic | Choice |
|---|---|
| Role | `ADMIN` — not selectable on Register |
| Seed | Email `admin@scoutbook.local`, password `admin123` (≥8), ACTIVE |
| Login / register password min | **≥8** (RFC 0001) |
| Register | Always `PENDING`; reject `role: ADMIN` |
| Login pending | `401` `Account pending approval` |
| Settings | Sidebar + `/settings` **ADMIN only**; CASL `manage Project` + `DocsSync` on ADMIN (not PO) |
| Users UI | `/users` ADMIN — Activate / Deactivate / Edit (name, email, role) / Change password (current + new + confirm) / Delete; multi-delete; cannot delete/demote last ADMIN or self |
| AI key | Personal `/settings/ai` for all roles (0041 unchanged) |

## API (JWT unless noted)

| Method | Path | Who |
|---|---|---|
| `POST` | `/auth/register` | public — PENDING user (no token) |
| `POST` | `/auth/login` | public — ACTIVE only |
| `GET` | `/users?page&pageSize` | ADMIN — paginated `{ items, page, pageSize, total, totalPages }` (default 10) |
| `PATCH` | `/users/:id/status` | ADMIN — body `{ status: 'ACTIVE' \| 'PENDING' }` |
| `PATCH` | `/users/:id` | ADMIN — body `{ name?, email?, role? }` |
| `PATCH` | `/users/:id/password` | ADMIN — body `{ currentPassword, newPassword, confirmPassword }` (each ≥8; new must match confirm) |
| `DELETE` | `/users/:id` | ADMIN — hard delete |
| `POST` | `/users/bulk-delete` | ADMIN — body `{ ids: number[] }` (max 100) |

## Data

`User.role` enum includes `ADMIN`.  
`User.status` enum `PENDING | ACTIVE` (column default ACTIVE for existing rows;
register sets PENDING).  
`User.name` short display name (default `''`; Admin edit + list).

## Out of scope

Email verify, invites, OAuth, password reset, multi-org.

## Acceptance criteria

- [x] Scouting + this RFC; AGENTS
- [x] Seed admin; pending login blocked; activate APIs + CASL
- [x] Settings Admin-only; Users page; AI key personal route; register copy
- [x] Tests, OpenAPI, graphify
