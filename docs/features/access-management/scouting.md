# Access management — Scouting

Feature: Admin Access (menus, feature permissions, user → projects)  
Status: Ready  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| Who edits which roles see which menus? | Hardcoded in sidebar | Admin-configurable | **ADMIN** only Access page | Ready |
| What is configurable? | N/A | Menus + feature abilities + project membership | Admin ops CASL fixed | Ready |
| Roles in matrix? | N/A | Registerable roles | PO PM DEVELOPER QA DESIGNER TECH_LEAD | Ready |
| Admin nav? | Sees all categories | Ops-focused | Hide Overview/Delivery/Process/Quality; System only | Ready |
| Who sees which Projects? | Every auth user sees all | Admin assigns | Default all until restricted; ADMIN always all | Ready |

## Current state

Sidebar menus + feature abilities via RFC 0047. Projects list is unfiltered.

## Expected

- `/access/menus`, `/access/permissions`, `/access/projects`
- `GET /access/menus` drives sidebar; ability matrix drives CASL
- `GET|PUT /access/projects` + filtered `GET /projects` (RFC 0048)

## Link to process

Supports Part 1 identity / ops without multi-org (RFC 0047, 0048).
