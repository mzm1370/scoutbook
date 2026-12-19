# Scoutbook — Agent Policy

Scoutbook captures PO/PM/Developer/QA decisions as structured written records
across an 8-stage process (Idea → Scouting → RFC → RACI → Implementation →
Testing → Review → Release), then syncs docs into a target repo and renders
process visuals.

**Canonical human policy:** [docs/process/general-policy.md](docs/process/general-policy.md)  
**Charter:** [docs/rfcs/0000-charter.md](docs/rfcs/0000-charter.md)

## Stack

| Layer | Tech |
|---|---|
| Monorepo | pnpm + Turborepo |
| API | NestJS 12 (ESM / `nodenext`), TypeORM, MySQL |
| Web | React 19 + Vite + React Router |
| UI | `@scoutbook/ui` (shadcn/ui radix-nova + Tailwind v4) |
| Types | `@scoutbook/types` |

## Commands

| Command | Purpose |
|---|---|
| `pnpm install` | Install workspace deps |
| `docker compose up -d` | MySQL on `localhost:3307` |
| `pnpm --filter @scoutbook/api start:dev` | API on `:3000` |
| `pnpm --filter @scoutbook/web dev` | Web on `:5173` (proxies `/api` → API) |
| `pnpm --filter @scoutbook/web build` | Typecheck + Vite production build |
| `pnpm --filter @scoutbook/api build` | Nest build |
| `pnpm --filter @scoutbook/api openapi:export` | Write OpenAPI YAML to `docs/api/` + `apps/api/openapi/` |
| `pnpm --filter @scoutbook/api test` | Unit tests |
| `pnpm --filter @scoutbook/api test:e2e` | E2E tests (needs MySQL) |
| `pnpm --filter @scoutbook/web test:e2e` | Playwright critical journey (needs MySQL + API + Vite — RFC 0033) |
| `pnpm lint` / `pnpm build` | Turbo lint / build all |
| `pnpm test` | Turbo `test` — API + web Vitest (RFC 0021 / 0032); not Playwright |
| GHA CI | `.github/workflows/ci.yml` — PR: P1 api + affected; `main`: full suite (RFC 0034–0036) |
| GHA nightly | `.github/workflows/nightly.yml` — scheduled full `pnpm test` + build (RFC 0037) |
| `pnpm check:flaky` | Quarantined skips must cite `flaky:#issue` (RFC 0038) |
| `pnpm test:stress` | Multi-rerun one spec (1–500) to prove flake fixes (RFC 0039) |
| `pnpm test:health-summary` | Summarize CI Vitest JSON into Actions/dogfood report (RFC 0040) |
| `pnpm test:health-summary` | Summarize CI Vitest JSON into Actions/dogfood report (RFC 0040) |
| `pnpm test:health-summary` | Summarize CI Vitest JSON into Actions/dogfood report (RFC 0040) |
| `pnpm test:affected` | Turbo unit tests for packages changed since `origin/main` (RFC 0035) |
| `pnpm test:p1` | Always-run inventory P1 package (`@scoutbook/api`) (RFC 0036) |

Swagger UI (local): `http://localhost:3000/docs`

## Web layout

After login, authenticated routes use `DashboardLayout`: collapsible sidebar
(menu), sticky header (user menu), and page body via `<Outlet />`.
Public routes (`/login`, `/register`) stay full-screen without the shell.
Board: `/board` — 8-stage Kanban (RFC 0011).

## Feature records (Epic 1+)

- `POST /features` — **PO only** (includes `processTrack` Light|RFC — RFC 0022)
- `GET /features`, `GET /features/:id` — any authenticated role
- `PATCH /features/:id` — **PO / PM**; update track/risk before Implementation (RFC 0022)
- `PATCH /features/:id/stage` — **PO / PM** only; forward one step (RFC 0004)
- Scouting: `GET|POST /features/:id/scouting`, `POST .../scouting/seed` (checklist
 template — RFC 0024), `PATCH .../scouting/:entryId` — any authenticated role
 (RFC 0003)
- RFC check: `GET|PUT /features/:id/rfc-check` — upsert short decision;
  `ACCEPTED` is PO/PM only (RFC 0005)
- UX design: `GET|PUT /features/:id/ux-design` — happy/empty/loading/error
  capture; gates RFC→RACI by process track (RFC 0028)
- Test plan: `GET|PUT /features/:id/test-plan` — Unit/Integration/E2E
  obligations before Implementation; gates RACI→Implementation (RFC 0029)
- Test health: `GET|PUT /features/:id/test-health` — post-release CI
  failure/flaky/duration watch notes (RFC 0030)
- RACI: `GET|PUT /features/:id/raci`, `POST .../raci/seed` (RFC 0006)
- Implementation log: `GET|PUT /features/:id/implementation-log` (RFC 0007)
- Testing checklist: `GET|PUT /features/:id/testing-checklist` (RFC 0008)
- Review checklist: `GET|PUT /features/:id/review-checklist` (RFC 0009)
- Release log: `GET|PUT /features/:id/release-log` (RFC 0010)
- Bug triage: `GET|POST /features/:id/bugs`, `PATCH .../bugs/:bugId` (RFC 0010)
- Decisions Needed: `GET /decisions-needed` (RFC 0012)
- Ambiguity tracking: `GET /ambiguity-tracking` (optional `status` filter — RFC 0023)
- Test inventory: `GET|POST|PATCH|DELETE /test-inventory` (RFC 0027)
- AI connection: `GET|PUT|DELETE /ai/connection` — per-user encrypted SpaceXSI
  (xAI) key (RFC 0041)
- AI scouting assist: `POST /features/:id/ai/suggest-scouting`,
  `POST .../ai/apply-scouting` — drafts then human Apply (RFC 0041);
  scouting Suggest includes other Projects’ Features as examples (RFC 0044)
- Cross-project AI fields: `POST /ai/suggest-fields` — opt-in drafts for
  new-feature / import-enhance / rfc-check / implementation-log using peer
  Project Features (RFC 0044)
- Repo Scout: `POST /project-import/analyze` (auth; 1–5 `repoUrls`),
  `POST /project-import/apply` (**PO**) — similar GitHub repos → one Feature +
  scouting; optional engineering AI merge + HITL stage drafts (RFC 0042 / 0045);
  Apply requires `projectId` (RFC 0043)
- Projects (multi-repo): `GET|POST /projects`, `GET|PATCH|DELETE /projects/:id`,
  `POST /projects/:id/sync` (**ADMIN** manage — RFC 0046) — Features require
  `projectId`; list/board/graph filter by active project (RFC 0043)
- Users (admin): `GET /users`, `PATCH /users/:id/status` (**ADMIN**) — pending
  register → activate (RFC 0046); seed `admin@scoutbook.local` / `admin123`
- Access menus: `GET /access/menus` (auth), `GET|PUT /access/matrix` (**ADMIN**);
  user→projects: `GET|PUT /access/projects` (**ADMIN** — RFC 0048); `GET /projects` filtered
  — sidebar visibility matrix per role (RFC 0047); Admin nav System-only
- Web routes: `/features`, `/features/new`, `/features/:id`, `/board`, `/decisions`,
  `/ambiguity`, `/inventory`, `/import` (Repo Scout), `/settings` (**ADMIN**),
  `/settings/ai` (personal AI key), `/users` (**ADMIN**),
  `/access/menus` + `/access/permissions` + `/access/projects` (**ADMIN**)
- RFCs: `0002`–`0012`, `0018`–`0048`

## Import aliases

| App | Alias | Maps to | Example |
|---|---|---|---|
| Web | `@web/*` | `apps/web/src/*` | `import { authApi } from '@web/lib/api'` |
| API | `@api/*` | `apps/api/src/*` | `import { ApiResponse } from '@api/common/http/api-response.js'` |

Prefer these full aliases over `../` relative paths. API imports keep the
`.js` extension (Nest ESM / `nodenext`). Web uses Vite `resolve.alias` +
tsconfig `paths`; API uses tsconfig `paths` + `tsc-alias` after compile.

## Architecture

```
apps/api/          NestJS — AuthModule, UsersModule, JWT, envelope interceptor/filter
apps/web/          React — auth pages, HttpClient, AuthProvider, dashboard
packages/ui/       Shared shadcn components + globals.css
packages/types/    Shared TS contracts + ApiSuccess/Failure envelopes
docs/rfcs/         Accepted RFCs (NNNN-*.md)
docs/features/     Per-feature scouting / process docs
docs/process/      Team & agent operating policy
docs/api/          HTTP envelope / error docs
```

## Architecture rules (must follow)

### 1. Uniform request / response envelope (middleware + interceptor)

All HTTP traffic uses one envelope. Controllers and page code must **not**
hand-roll response wrappers or parse ad-hoc error shapes.

| Side | Mechanism | Shape |
|---|---|---|
| API success | `ResponseTransformInterceptor` | `{ success: true, data, meta }` |
| API failure | `AllExceptionsFilter` + `ApiResponse` | `{ success: false, error }` |
| API request | `RequestContextMiddleware` | sets `x-request-id` / `requestId` |
| Web request/response | `HttpClient` class | unwraps `data`; maps `error` → `ApiError` |

- Types: `ApiSuccessResponse`, `ApiFailureResponse`, `ApiErrorBody`, `ApiMeta`
  in `@scoutbook/types`.
- Docs: [docs/api/errors.md](docs/api/errors.md).
- Do not return raw payloads from controllers for “special” endpoints unless
  documented; prefer letting the interceptor wrap.

### 2. Prefer shared functions

Put reusable logic in named modules (`lib/`, `common/`, `utils/`) and **call
those functions** instead of copying snippets across pages/controllers.

Examples: `unwrapApiData`, `apiErrorFromBody`, `ApiResponse.success` /
`failure` / `codeForStatus` / `normalizeMessage`, label helpers in
`apps/web/src/lib/labels.ts`.

### 3. Prefer shared classes

Cross-cutting behavior belongs in **classes** (or Nest providers) that callers
reuse — not one-off objects inline.

| Class | Role |
|---|---|
| `ApiResponse` | Build success/failure envelopes (API) |
| `HttpClient` | Single fetch entry for the web app |
| `ApiError` | Typed client-side HTTP failure |
| Nest filters / interceptors / middleware | Wire envelope + request context |

New API modules should return domain data only; leave envelopes to the global
interceptor/filter. New web features should call `authApi` / `featuresApi`
(or extend them) via `HttpClient`, not raw `fetch`.

## Process policy (must follow)

1. **Docs before code for new features.** Write/update scouting + RFC under
   `docs/` before implementing. Keep fields structured (not free-form blobs).
2. **Charter bounds.** Respect MVP in / out of scope in RFC 0000. Do not add
   OAuth, multi-org, refresh tokens, video/chat, or direct-to-main GitHub sync
   without a new RFC.
3. **Auth contract.** Follow [docs/rfcs/0001-authentication.md](docs/rfcs/0001-authentication.md)
   and [0046](docs/rfcs/0046-admin-pending-users.md). Never return `passwordHash`.
   Wrong password: `"Invalid credentials"`; pending: `"Account pending approval"`.
4. **Secrets.** Never commit `.env`, tokens, or API keys. Ship `.env.example`
   only. Docs sync supports PAT or GitHub App installation tokens (RFC 0031).
   AI keys are per-user, encrypted at rest (RFC 0041); never return plaintext.
5. **Shared types first.** Public API shapes live in `@scoutbook/types`; apps
   import them — do not duplicate interfaces.
6. **UI consistency.** New web UI uses `@scoutbook/ui` + Tailwind tokens.
   Prefer react-hook-form + Zod for forms.
7. **API style.** Nest ESM: use `@api/...` absolute aliases (with `.js`
   extensions). Validate with `class-validator` DTOs + global `ValidationPipe`.
   Protect routes with JWT; mark public routes `@Public()`. Uniform envelopes
   via Architecture rules above. Web uses `@web/...` aliases (Vite + tsconfig).
8. **Small diffs.** Change only what the task needs. No drive-by refactors.
9. **Commits.** Only when the user asks. Prefer conventional, why-focused messages.

## Product UX rules (must follow)

Audience: **PO, PM, DEVELOPER, QA**. They run a real delivery lifecycle; they
do **not** enjoy long writing. Scoutbook must feel light to use and solid for
process.

### 1. Fully responsive (best practices)

- Every authenticated and public screen must work on **phone, tablet, and desktop**.
- Prefer mobile-first Tailwind (`sm:` / `md:` / `lg:`); no horizontal scroll traps.
- Touch targets ≥ 44px where practical; sidebar collapses to sheet/icon on small screens.
- Tables: essential columns first; hide secondary columns on narrow viewports or use cards.
- Forms: single-column on mobile; full width inputs; sticky primary actions when helpful.
- Test mental model: usable one-handed on a phone without zooming.

### 2. Short input, flexible capture (Idea → Implementation)

- Optimize for **short, structured fields** — not essays. Labels, placeholders, and
  helpers that ask for one clear sentence beat blank textareas.
- Accept progressive completeness: allow saving early stages with **minimum viable
  fields**; richer detail can come later (Scouting / RFC / RACI).
- Prefer selects, badges, status chips, and templates over free-form walls of text.
- Validation: firm on shape (email, enum, min length for safety) but **forgiving**
  on verbosity — do not force long narratives to proceed.
- From Idea through Implementation, friction must stay low so busy roles actually use it.

### 3. Easy login, enjoyable system

- Auth paths stay obvious: register → login → land on dashboard in few steps.
- Clear errors via toast + inline field errors; never opaque failures.
- Fast perceived performance: loading states, empty states with one next action.
- Navigation predictable (sidebar + header); user always knows where they are.
- Delight = clarity and speed, not decoration. Avoid clutter, modal stacks, and busy chrome.

### 4. Smooth professional lifecycle (dev happy, business safe)

- Preserve the 8-stage pipeline so **business** keeps visibility and control
  (written decisions, stage, risk, RACI) without process setbacks.
- Preserve **developer** satisfaction: unambiguous specs, low ceremony UI, no
  busywork forms, clear “what’s blocking me / what’s next”.
- Stage moves and records should feel like a calm workflow tool — not a PM
  bureaucracy tax and not a free-for-all that loses auditability.
- When UX and ceremony conflict: **shortest path that still leaves a durable,
  structured record** wins.

## Roles (v1)

`ADMIN | PO | PM | DEVELOPER | QA | DESIGNER | TECH_LEAD` — identity + role on
the user/JWT (RFC 0025 / 0046). `ADMIN` is seeded, not self-registerable;
Settings + user activate/deactivate are Admin-only. CASL:
[RFC 0019](docs/rfcs/0019-casl-permissions.md) (+ 0025, 0046). RACI manage =
PO/PM/TECH_LEAD. Per-step RACI letter ACL:
[RFC 0026](docs/rfcs/0026-raci-letter-acl.md).

## Environment (API)

`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME`, `JWT_SECRET`, `PORT`,
`DOCS_SYNC_ENCRYPTION_KEY` (also encrypts per-user AI API keys — RFC 0041)
— see `apps/api/.env.example`.

## Testing expectations

- Prefer unit tests for auth/services and smoke curls for HTTP contracts.
- Do not weaken security checks to make tests pass.
- Always-run vs targeted areas: [docs/process/test-inventory.md](docs/process/test-inventory.md) (RFC 0018).
- Path owners: [`.github/CODEOWNERS`](.github/CODEOWNERS) (RFC 0020).

## graphify

This project has a knowledge graph at `graphify-out/` with god nodes, community
structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions
before doing anything else.

Rules:
- Before broad codebase exploration, prefer `graphify query "<question>"` when
  `graphify-out/graph.json` exists. Use `graphify path "<A>" "<B>"` for
  relationships and `graphify explain "<concept>"` for focused concepts.
- If `graphify-out/wiki/index.md` exists, use it for navigation.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture review when
  query/path/explain are not enough.
- After modifying code, run `graphify update .` to keep the graph current
  (AST-only, no API cost).
