# AI API Key Participation — Scouting

Feature: AI-Assisted Process Participation  
Status: Investigating  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| How does AI participate? | No AI integration | User provides API key (OpenAI, Anthropic, Grok, etc.) stored securely | Not decided | Investigating |
| In which stages does AI help? | N/A | RFC drafting, scouting question suggestions, RACI proposals, test scenario ideas, ambiguity resolution prompts | Yes (user request) | Ready |
| Does AI write code or only assist process? | N/A | Primarily process artifacts (RFCs, scouting tables, checklists); optional code suggestions with human review | Not decided | Decision Required |
| Key storage & security | N/A | Encrypted at rest, per-user or per-org, never logged | Must be secure | Investigating |
| Human-in-the-loop? | N/A | Always — AI proposes, PO/Developer/QA approves | Yes | Ready |

## Current state

The feature lifecycle (8 stages), RFC process, scouting, RACI, and checklists are fully documented and partially implemented in the web/API, but no AI assistance.

## Expected

- User connects an AI provider via API key in settings.
- AI can be invoked on:
  - Feature idea → draft scouting questions and risk tier suggestion.
  - Scouting → fill expected behavior from current state description.
  - RFC check → auto-generate RFC draft from template when criteria are met.
  - RACI → propose letter assignments based on role descriptions.
  - Testing → suggest unit/E2E scenarios from acceptance criteria.
  - Review → checklist completeness check.
- All AI output is marked as draft and requires explicit human acceptance (especially PO for ambiguities and priorities).
- Integration points: Feature record UI, RFC editor, Scouting panel.

## Link to process

Directly supports Part 6 (RFC), Part 2 (Scouting), Part 3 (Roles), and Part 14 (Feature Lifecycle) by reducing the manual writing overhead while keeping the "nothing advances while ambiguous" rule.
