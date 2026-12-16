# Admin users — Scouting

Feature: Admin role + pending user confirmation  
Status: Ready  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| Who manages Settings / Projects? | PO | Single tenant admin | **ADMIN** only (Settings + Project/Docs Sync) | Ready |
| Who confirms new accounts? | Anyone can login after register | Gate before login | Register → **PENDING**; Admin Activate → **ACTIVE** | Ready |
| Bootstrap admin? | None | Seeded local admin | `admin@scoutbook.local` / `admin123` (ACTIVE) | Ready |
| Can register as ADMIN? | N/A | No | ADMIN not on Register form | Ready |

## Current state

Open register + immediate login. Settings (Projects, Docs Sync, AI) visible to all;
Project manage is PO. No account approval.

## Expected

- Seeded ADMIN; Users page to activate/deactivate
- Settings sidebar/route Admin-only
- Personal AI key at `/settings/ai` for all roles

## Link to process

Supports Part 1 identity without multi-org or email verification (RFC 0046).
