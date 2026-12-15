# CLAUDE.md — Weekly Crypto Pulse

Public repo. No plans, state, or security notes here (they live in the private brain).

## Read before working
- docs/operations/decision-register.md — locked decisions (D-01…D-15); do not contradict them.
- docs/operations/agent-operating-model.md — agent roles and hard constraints (r1.1; subscriptions section under review).
- docs/operations/security.md — security baseline.
- docs/operations/llm-integration.md, model-configuration.md — LLM stack and per-agent config.
- .claude/agents/*.md — agent specs. Script prompts are separate: update both (see R2.1.1 #7).

## Branching (every feature or fix)
1. One release branch at a time: `release/rX.Y.Z`, cut from `main`, with its goals agreed before work starts.
2. Each atomic task gets a branch `WCP-###/<short-slug>` (next free number), cut from the current release branch. Its PR targets the release branch.
3. When every WCP branch for the release goals is merged into the release branch, open `release/rX.Y.Z → main`. The operator reviews it. Tag `vX.Y.Z` after the merge.
4. Exceptions (D-15): Dependabot PRs and hotfixes go straight to `main`. Hotfix branch `hotfix/HF-###-<slug>`, with its own counter and an entry in docs/operations/hotfix-log.md. Afterwards, sync `main` into the release branch.

## Rules
- Every merge to `main` needs the operator's explicit yes on that PR (D-15). After that yes, an agent may perform the merge, pinned to the reviewed head commit with green CI.
- One PR per logical change; never push to main or release/*; never open a PR straight to main (except D-15).
- Do not open real .env* files; use .env.example.
- Dependabot majors require human review (D-09).
