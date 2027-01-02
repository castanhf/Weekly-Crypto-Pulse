# Model Configuration

## Overview

Anthropic is the only LLM provider (D-16). `lib/llm/client.ts` calls it with retries; there is no cross-provider fallback.

- **Claude Sonnet 4.6** (`claude-sonnet-4-6`): writers and the daily editor. Published prose and its review, where editorial quality matters most.
- **Claude Haiku 4.5** (`claude-haiku-4-5`): the daily researcher. Structured data gathering, at a lower price.

## Per-Agent Configuration

Each script defines its own `*_LLM` constant, so the model is visible at the call site (D-07):

```typescript
// Writer: Sonnet 4.6 for editorial quality (D-16, D-07).
const WRITER_LLM = {
  model: 'claude-sonnet-4-6' as const
} as const;
```

The Anthropic provider sends `request.model` unchanged, so the constant is the model that runs.

## Agent Routing Table

| Script | `*_LLM` const | Role | Model |
|--------|--------------|------|-------|
| `generate-daily-input.ts` | `RESEARCHER_LLM` | Daily researcher | **Haiku 4.5** |
| `generate-daily-report.ts` | `WRITER_LLM` | Daily writer | **Sonnet 4.6** |
| `review-daily-report.ts` | `EDITOR_LLM` | Daily editor | **Sonnet 4.6** |
| `generate-report-input.ts` | `WEEKLY_LLM` | Weekly report (writes the full published report in one call) | **Sonnet 4.6** |
| `run-sunday-digest-pipeline.ts` | `SUNDAY_DIGEST_LLM` | Sunday digest writer (disabled, D-10) | **Sonnet 4.6** |

## Prices (Anthropic list prices, per million tokens)

| Model | Input | Output |
|-------|-------|--------|
| Claude Haiku 4.5 | $1 | $5 |
| Claude Sonnet 4.6 | $3 | $15 |

Each call logs its token usage (`"event":"usage"` lines in the workflow log), and the operator gets the cost of each report by email every week (see `email-distribution.md`). The prices used there are in `lib/llm/prices.ts`: keep both in step.

## Swapping Models

To change a model for a single agent, update only that agent's `*_LLM` constant and the `LlmModel` type in `lib/llm/types.ts` if the model is new. Add the model to `PIPELINE_MODELS` in `scripts/smoke-llm.ts` (the typecheck fails without it), check that the LLM smoke test passes, and record the change in the decision register.

## Rationale

**Sonnet 4.6 for writers (WCP-151/152).** Testing on gpt-4o-mini showed a quality ceiling that prompt engineering alone could not overcome: advisory framing persisted through 5 rounds, the editor's Check 3 hallucinated in ~40% of rounds, and summaries kept leading with prices. Sonnet 4.6 produced noticeably better output on the first pass.

**Haiku 4.5 for the researcher (D-16).** The researcher extracts catalysts and curates news into a fixed JSON shape. Haiku 4.5 costs a third of Sonnet 4.6 per token.

**Sonnet 4.6 for the editor (D-16).** In the WCP-238 comparison, a Haiku 4.5 editor approved three drafts in the first round although they contained factual errors (a contradiction about which asset fell more, unsourced historical comparisons). The editor is the last check before publication, so it stays on Sonnet.

## Per Policy C

If the Haiku researcher's output is observably worse in practice (missed or invented catalysts), document the finding and propose moving it back to Sonnet. Do not autonomously revert.
