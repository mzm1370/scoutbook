# Similar Project Import / GitHub Search — Scouting

Feature: Similar Project Import  
Status: Investigating  

## Checklist

| Question | Current state | Expected | Decision | Status |
|---|---|---|---|---|
| How does a user start a new project in Scoutbook? | Manual creation of Feature records | Option to search similar projects on GitHub or paste a GitHub URL to bootstrap | Not decided | Investigating |
| What is extracted from a similar GitHub project? | N/A | Structure, tech stack, existing tests, package boundaries, or process docs | Not decided | Investigating |
| Who guides the user after import? | N/A | Role-based guidance (PO for priority/risk, Developer for modularization, QA for test inventory) | Not decided | Decision Required |
| Is this for onboarding brownfield projects? | No | Yes — help map existing repo to the targeted-testing process | Yes (from user request) | Ready |
| Privacy / access for private repos? | N/A | GitHub App or personal token with least privilege | Not decided | Investigating |

## Current state

Project creation is done by creating Feature records and scouting tables manually. No GitHub import or similarity search exists.

## Expected

- User can search GitHub for similar projects (by language, topics, or keywords) or paste a repo URL.
- System analyzes the repo (public or with token) for modular structure, test setup, dependency graph readiness.
- Provides role-specific guidance:  
  - **PO**: Suggest risk tiers and inventory priorities based on similar projects.  
  - **Developer**: Recommend package boundaries or Turborepo/Nx migration steps.  
  - **QA**: Suggest initial test tagging and P1 always-run candidates.  
- Output is a draft scouting table and readiness checklist (Part 4 of the process doc).

## Link to process

This supports Part 12 (Brownfield remediation) and Part 2 (Scouting) by accelerating the baseline assessment for an existing codebase.
