# AI API Key Participation — Scouting

Feature: AI-Assisted Process Participation  
Status: Ready  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| How does AI participate? | No AI integration | User provides SpaceXSI (xAI) API key stored encrypted per user | Per-user encrypted key; provider XAI only (RFC 0041) | Ready |
| In which stages does AI help? | N/A | RFC drafting, scouting question suggestions, RACI proposals, test scenario ideas, ambiguity resolution prompts | v1: scouting suggestions only; other stages later | Ready |
| Does AI write code or only assist process? | N/A | Primarily process artifacts (RFCs, scouting tables, checklists); optional code suggestions with human review | Process artifacts only — no code generation in v1 | Ready |
| Key storage & security | N/A | Encrypted at rest, per-user or per-org, never logged | Per-user AES-256-GCM via `DOCS_SYNC_ENCRYPTION_KEY`; never return plaintext | Ready |
| Human-in-the-loop? | N/A | Always — AI proposes, PO/Developer/QA approves | Suggest returns drafts; Apply creates INVESTIGATING scouting rows after confirm | Ready |

## Current state

The feature lifecycle (8 stages), RFC process, scouting, RACI, and checklists are
implemented. No AI assistance existed before RFC 0041.

## Expected

- User connects SpaceXSI (xAI) via API key in Settings.
- On Feature scouting: **Suggest with AI** → preview drafts → **Apply** selected rows.
- All AI output is draft until the user applies; apply creates `INVESTIGATING` rows
  (decision empty) for human completion.
- Integration points: Settings, Feature scouting panel.

## Link to process

Supports Part 6 (RFC), Part 2 (Scouting), Part 3 (Roles), and Part 14 (Feature
Lifecycle) by reducing writing overhead while keeping “nothing advances while
ambiguous.”
