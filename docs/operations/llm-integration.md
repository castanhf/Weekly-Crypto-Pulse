# LLM Integration

## Provider architecture

Anthropic is the only LLM provider (D-16). Each pipeline script sets its model in its own `*_LLM` constant (D-07):

| Role | Model |
|---|---|
| Daily researcher | `claude-haiku-4-5` |
| Writers (daily, weekly, Sunday digest), daily editor | `claude-sonnet-4-6` |

See `docs/operations/model-configuration.md` for the per-script routing table.

### Client (`lib/llm/client.ts`)

`callLlm(request, options?)` calls Anthropic with retries:
- Retries retryable errors (429, 5xx, network) with backoff: 60 s, 180 s, 540 s by default (D-03 policy)
- Non-retryable errors (auth, other 4xx, schema validation) are thrown immediately
- There is no cross-provider fallback. A run that still fails after its retries takes the pipeline's own failure path (the daily placeholder, or the failure email)

### Provider notes

**Anthropic** (`lib/llm/providers/anthropic.ts`):
- Reads `ANTHROPIC_API_KEY` from the environment
- Sends `request.model` as the model, so the script decides which model runs
- JSON mode is handled via system-prompt instructions (no `response_format` equivalent)
- Logs one `{"event":"usage", model, inputTokens, outputTokens}` line per call to stderr, so the cost of a run can be summed from the workflow log

GitHub Models (the former primary provider) was retired by GitHub on 2026-07-30 and was removed from the code in r2.4.0.

## Smoke test

`npm run smoke:llm` sends one minimal request to every model the pipeline uses:

```
LLM Smoke Test
==============
✓ ANTHROPIC_API_KEY present
✓ anthropic (claude-haiku-4-5) responded (15in / 2out tokens): "PONG"
✓ anthropic (claude-sonnet-4-6) responded (15in / 2out tokens): "PONG"
```

The test exits non-zero if **any** model fails.

Run locally before any LLM-dependent pipeline work:
```bash
npm run smoke:llm
```

On GitHub, the **LLM smoke test** workflow (`.github/workflows/llm-smoke.yml`) runs the same script with the real `ANTHROPIC_API_KEY` secret:
- by hand (Actions → LLM smoke test → Run workflow), for example after rotating the key or topping up credit;
- on pull requests that change `lib/llm/**`, the smoke script or the workflow. Dependabot and fork PRs are skipped, because they have no access to the secret.

There is no schedule: the daily pipeline already calls both models every day and emails the operator when it fails. One run costs well under $0.01.

## Environment variables

| Variable | Notes |
|---|---|
| `ANTHROPIC_API_KEY` | GitHub Actions secret; set in `.env.local` for local dev; rotate annually (1 Jan) |

## Error kinds

| Kind | Retryable | Typical cause |
|---|---|---|
| `auth` | No | Missing or invalid API key |
| `rate-limit` | Yes | Request rate exceeded |
| `transient` | Yes | 5xx, network error, empty content |
| `schema-validation` | No | LLM output failed JSON schema check |
| `unknown` | No | Unexpected non-5xx error |
