# Similar Project Import / GitHub Search — Scouting

Feature: Similar Project Import  
Status: Ready  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| How does a user start a new project in Scoutbook? | Manual Feature create | Paste GitHub URL to bootstrap | Paste `owner/repo` or URL only; no similarity search in v1 (RFC 0042) | Ready |
| What is extracted from a similar GitHub project? | N/A | Structure, tech stack, tests, package boundaries | Heuristics via GitHub Contents API (root + key files); no clone | Ready |
| Who guides the user after import? | N/A | Role-based guidance | Short `poNotes` / `developerNotes` / `qaNotes` from heuristics; human Apply | Ready |
| Is this for onboarding brownfield projects? | No | Yes | Yes | Ready |
| Privacy / access for private repos? | N/A | Token with least privilege | Public unauthenticated; private/rate-limit uses Docs Sync PAT/App token | Ready |

## Current state

Feature records and scouting are manual. Docs Sync already stores an encrypted
workspace GitHub credential. RFC 0042 adds analyze + PO Apply import.

## Expected

- `/import`: paste repo URL → Analyze → preview role notes + scouting drafts  
- PO Apply creates Feature (IDEA then SCOUTING) + selected INVESTIGATING rows  
- No search, clone, LLM, or auto test-inventory write in v1  

## Link to process

Supports Part 12 (Brownfield) and Part 2 (Scouting).
