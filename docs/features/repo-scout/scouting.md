# Repo Scout — Scouting

Feature: Repo Scout (multi-repo AI)  
Status: Ready  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| Menu name | Import project | Clear delivery name | **Repo Scout**; route stays `/import` | Ready |
| How many GitHub URLs? | One | Several similar peers | 1–5 URLs as research inputs for **one** Feature | Ready |
| AI role | Heuristics only (+ optional Enhance) | Strong engineering analysis | Staff-engineer SpaceXSI merge when Grok key present; heuristics always; **Help me define** for stuck PO title/problem/poNotes (0044) | Ready |
| What does Apply write? | Feature + scouting | Same + HITL stage drafts | Feature + selected scouting; stage drafts preview only until panel Save | Ready |
| Auto-fill all detail panels? | N/A | No silent writes | Drafts in preview / sessionStorage; human Save per panel | Ready |

## Current state

RFC 0042 analyzes one GitHub URL with heuristics and Applies Feature + scouting.
RFC 0044 can Enhance preview text from peer Projects. Teams still cannot paste
several similar repos and get engineering-grade drafts for later stages.

## Expected

- Sidebar **Repo Scout**
- Multi-URL analyze → one merged preview (sources + Feature + scouting + stage drafts)
- Apply creates one Feature in the active Settings Project
- Stage drafts (RFC / UX / test plan / impl) remain HITL

## Link to process

Supports Part 2 Scouting and brownfield onboarding without multi-org or code gen.
