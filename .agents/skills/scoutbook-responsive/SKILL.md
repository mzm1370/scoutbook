---
name: scoutbook-responsive
description: >
  Enforce Scoutbook full-responsive UI (phone/tablet/desktop) when building or
  fixing pages, forms, headers, Settings, boards, or any web layout. Use for
  mobile bugs, horizontal scroll, oversized buttons, cramped header controls,
  Settings/Projects list actions, or when the user asks for responsive design.
  Slash: /scoutbook-responsive. Policy source: AGENTS.md Product UX §1.
---

# Scoutbook responsive UI

Canonical rules live in `AGENTS.md` → **Product UX rules → 1. Fully responsive**.
Do not invent a second policy; apply this checklist on every web UI change.

## Before shipping a page or panel

1. **Phone first** — layout must work at ~360px width without horizontal scroll.
2. **`min-w-0`** on flex/grid children that hold text or lists (cards, rows, header).
3. **Stack → row** — `flex-col` / `grid` on mobile; `sm:flex-row` only when space allows.
4. **Full-width primary actions on mobile** — `w-full touch-manipulation sm:w-auto`; touch ≥ `min-h-11` for Save/Create/Sync.
5. **Secondary / AI Suggest** — compact `size="sm"` ghost beside labels; never a large header CTA.
6. **Lists with actions** — content `min-w-0` + `break-words` / `break-all` for URLs; action buttons in `grid grid-cols-3 gap-2 w-full sm:flex sm:w-auto` (or wrap), not a single overflowing row.
7. **Forms** — single column; inputs `w-full min-h-11`; SelectTrigger `h-11 min-h-11 w-full`.
8. **Header** — project switcher and profile same height (`h-10`); hide crumb on `sm` down if crowded; no overflow.
9. **Page shell** — prefer `mx-auto w-full min-w-0 max-w-*` for settings/forms; cards `overflow-hidden` + tighter `px-4 sm:px-6`.

## Reference pattern

`apps/web/src/pages/SettingsPage.tsx` — project rows, Sync/Edit/Delete grid, full-width form CTAs.

## When fixing “not responsive”

1. Reproduce at phone width (DevTools or mental model).
2. Fix overflow (`min-w-0`, `break-all`, hide non-essential chrome).
3. Make primary buttons full-width on mobile; keep secondary compact.
4. Re-check tablet (`sm`/`md`) and desktop — do not break large screens.

## Out of scope

Do not weaken auth, envelopes, or API contracts for layout. Do not mass-change unrelated pages unless the user asked for a sweep.
