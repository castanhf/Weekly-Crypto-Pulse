# CLAUDE.md — Weekly Crypto Pulse

Public repo. No plans, state, or security notes here (they live in the private brain).

## Read before working
- docs/operations/decision-register.md — locked decisions (D-01…D-12); do not contradict them.
- docs/operations/agent-operating-model.md — agent roles and hard constraints (r1.1; subscriptions section under review).
- docs/operations/security.md — security baseline.
- docs/operations/llm-integration.md, model-configuration.md — LLM stack and per-agent config.
- .claude/agents/*.md — agent specs. Script prompts are separate: update both (see R2.1.1 #7).

## Rules
- One PR per logical change; never push to main or release/*.
- Do not open real .env* files; use .env.example.
- Dependabot majors require human review (D-09).
