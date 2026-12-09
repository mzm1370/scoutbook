# Cross-project AI field suggestions — Scouting

Feature: Cross-project AI Suggest  
Status: Ready  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| Where does Import Apply land? | Active Settings Project | Same | Keep `projectId` on Apply (RFC 0043) | Ready |
| Can AI use Features from other Projects? | No | Yes | Context pack of other Projects’ Features (title/problem/stage) | Ready |
| When does AI suggest? | Scouting Suggest only | New Feature + Import enhance + key text fields | Opt-in **Suggest** buttons; drafts only; human Apply/accept | Ready |
| Auto-fill every field always? | N/A | No | Only when user clicks Suggest; empty or partial text OK | Ready |
| Code generation? | Out | Still out | Process text only; no code | Ready |

## Current state

RFC 0041 suggests scouting for one Feature. Multi-repo Projects (RFC 0043) exist
but AI prompts ignore sibling Projects. Import heuristics do not compare to
in-app Features.

## Expected

- Suggest uses short snippets from other Projects’ Features as examples  
- New Feature / Import / selected stage panels get Suggest controls  
- User keeps or edits drafts; nothing writes until explicit save/Apply  

## Link to process

Supports Part 2 (Scouting) and brownfield multi-repo work without multi-org.
