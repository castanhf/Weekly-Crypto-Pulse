# Decision Register

This file records architectural and operational decisions that shaped the project — the kind of choices where the context behind them matters as much as the choice itself. New entries are appended; existing entries are updated in place when a decision is revisited.

---

## D-01 — Environment variable policy

**Decision:** Minimal env vars; justified additions only.

**Current set (8 live, excluding auto-injected GITHUB_TOKEN and dev-only ENABLE_FULFILLMENT_ASSIST and NEXT_PUBLIC_ANALYTICS_ENABLED):**

| Variable | Purpose | When added |
|---|---|---|
| `STRIPE_PAYMENT_LINK_WEEKLY_PRO` | Stripe Payment Link for Weekly Pro Single Issue CTA | R1 |
| `STRIPE_PAYMENT_LINK_MONTHLY_BUNDLE` | Stripe Payment Link for Monthly Bundle CTA | R1 |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL for metadata and share links | R1 |
| `NEXT_PUBLIC_X_HANDLE` | Optional X/Twitter handle for Open Graph metadata | R1 |
| `ANTHROPIC_API_KEY` | Anthropic API key. Required by both pipelines: Anthropic is the only LLM provider (D-16) | R2.0 (WCP-105), swapped R2.1 (WCP-132) |
| `RESEND_API_KEY` | Resend API key: signup confirmation, subscriber list and newsletter sends (D-21). Separate keys in Vercel and GitHub Actions | r2.5.0 (WCP-249) |
| `SIGNUP_TOKEN_SECRET` | Encrypts newsletter confirmation links, so no database is needed. Vercel only | r2.5.0 (WCP-250) |
| `NEWSLETTER_SEND_ENABLED` | Switch for the automatic emails: only `true` sends. A GitHub Actions repository variable, not a secret (D-21) | r2.5.0 (WCP-251) |

**R2.1 audit note (WCP-136):** Reconciled actual env var count with documentation. Previous D-01 listed `BEEHIIV_API_KEY` as "planned" and omitted `BEEHIIV_PUBLICATION_ID`. Both are now live. The daily-pipeline.yml workflow was also corrected to use `ANTHROPIC_API_KEY` instead of the legacy `OPENAI_API_KEY` reference (the OpenAI→Anthropic swap happened in WCP-132 but the workflow env var was not updated).

**R2.1 pre-merge audit (WCP-139):** The Stripe Payment Link env vars (`STRIPE_PAYMENT_LINK_WEEKLY_PRO`, `STRIPE_PAYMENT_LINK_MONTHLY_BUNDLE`) were confirmed intentional — the env-var-driven approach was introduced in R1 and is documented in `.env.example`. The "/pro page shows checkout unavailable" behavior is by design when the env vars are not set. Fix is operator-side: populate the vars in Vercel with actual Stripe Payment Link URLs. `NEXT_PUBLIC_ANALYTICS_ENABLED` added to `.env.example` as a dev-only optional var (not counted in live total).

**Original constraint (R1):** "no more than four env vars." Enforced strictly through R1.

**Updated constraint (R2.0):** Minimal env vars; justified additions only. Each addition requires a documented reason in this register.

> The two notes below on `ANTHROPIC_API_KEY` are history. Since D-16 (r2.4.0) there is no fallback and the key is required.

**Justification for ANTHROPIC_API_KEY (added WCP-105 as OPENAI_API_KEY, swapped to Anthropic in WCP-132):** Pipeline reliability. GitHub Models (the primary LLM provider) is a free tier with rate limits and occasional availability gaps. The weekly pipeline is time-critical (Monday 06:00 UTC automation). Anthropic serves as a fallback provider in `lib/llm/client.ts` — the client retries on the primary, then falls back automatically. A hard usage cap via prepaid credit is set at console.anthropic.com to prevent runaway costs. The key is optional at runtime (the pipeline attempts GitHub Models first), but strongly recommended.

**R2.1 swap: OpenAI → Anthropic Sonnet 4.6 as fallback (WCP-132).** Operator chose Anthropic for editorial quality preference and ecosystem alignment. When fallback fires, output quality must match or exceed primary. Sonnet 4.6 is materially better at editorial writing and instruction-following than Haiku at our small fallback-only usage volume; cost difference is negligible at 100% fallback rate.

**Note on CRYPTOPANIC_API_KEY (added WCP-123, removed WCP-124):** CryptoPanic discontinued their free API tier on 2026-04-01. The integration was removed in WCP-124 and replaced with a multi-source RSS aggregator (`lib/news/rss-aggregator.ts`) requiring no API key. News now comes from public RSS feeds (CoinDesk, The Block, Decrypt, CoinTelegraph, Bloomberg Crypto, Ethereum Foundation Blog). The aggregator uses Jaccard dedup and cross-source coverage to score importance.

---

## D-02 — Schema versioning policy

**Decision:** All artifacts carry a `schemaVersion` field using `{artifact-type}@{major}.{minor}` format.

**Rationale:** Enables validators and repository layers to dispatch per version, supporting additive changes (minor bumps) without breaking existing artifacts. The legacy `"1.0"` string is aliased to `"weekly@1.0"` for backward compatibility with R1-era artifacts.

**Versions in use:**

| Artifact type | Current version | Notes |
|---|---|---|
| Weekly report | `weekly@1.4` | Introduced in WCP-262. Adds optional `emailTeaser` field, so the weekly email can be short. `weekly@1.3` = sectionLabels (WCP-153). `weekly@1.2` = capitalFlows (WCP-123). `weekly@1.1` = plainspokenOpening. `weekly@1.0` = legacy. |
| Daily report | `daily@1.2` | Introduced in WCP-153. Top-N winners/losers (N=1); `MoverEntry` gains `priceUsd`+`priceChange24hUsd`; `whatMoved` gains `sectionLabels`. `daily@1.1` = weeklyFooter (WCP-132). `daily@1.0` = initial (WCP-102). |

**Bump rules:** Minor bumps for additive optional fields. Major bumps for breaking structural changes. A major bump requires a migration plan (new validator branch + documentation update here).

**Coordination checklist:** See `docs/operations/schema-bumps.md` for the full layer-by-layer checklist. The automated guard is `lib/reports/schema-bump-coverage.test.ts` — it walks `VALID_DAILY_SCHEMA_VERSIONS` and `VALID_WEEKLY_SCHEMA_VERSIONS` and verifies that both the artifact validator and repository parser support every listed version.

---

## D-03 — Two-provider LLM architecture

> Superseded by D-16 (r2.4.0): Anthropic is the only provider; GitHub Models was removed. The retry/backoff policy below still applies.

**Decision:** GitHub Models is the primary LLM provider; Anthropic is the sole fallback. No third provider.

**Rationale:** GitHub Models is free and uses `GITHUB_TOKEN` (auto-injected in every Actions workflow), making it zero-marginal-cost for the pipeline. Anthropic adds cost but provides reliability when GitHub Models hits rate limits or is unavailable. Adding a third provider would add complexity without proportionate reliability gain — the bottleneck is prompt quality, not provider diversity.

**Implementation:** `lib/llm/client.ts` with `callGithubModels` and `callAnthropic` as provider functions. Retry policy: 3 retries with exponential backoff (1m, 3m, 9m) on retryable errors before falling back. Both providers use identical request/response types (`LlmRequest`, `LlmResponse` in `lib/llm/types.ts`).

### LLM provider stack (R2.1)

Primary: **GitHub Models** with `gpt-4o-mini`. Free with GITHUB_TOKEN auth.
Fallback: **Anthropic API** with `claude-sonnet-4-6`. Pay-as-you-go with prepaid credit.

Rationale for Sonnet 4.6 over Haiku 4.5 as fallback model: when fallback fires, output quality must match or exceed primary. Haiku may produce noticeably different (lower-quality) editorial output than gpt-4o-mini on GitHub Models. Sonnet is materially better at editorial writing and instruction-following at our small fallback-only usage volume; cost difference is negligible ($30-40/year worst case at 100% fallback rate).

Retry/backoff policy unchanged: 60s/180s/540s exponential backoff on retryable errors, fall through to secondary on persistent or non-retryable failures.

**Constraint:** Do not add a third fallback or speculative providers without revisiting this decision.

---

## D-04 — Brand naming: "Crypto Pulse" vs "Weekly Crypto Pulse"

**Decision (WCP-107):** "Crypto Pulse" is the master brand for all site chrome. "Weekly Crypto Pulse" and "Daily Crypto Pulse" are cadence prefixes reserved for per-artifact metadata (report titles, pro-pack headers, product names).

**Rationale:** The site will eventually host daily and weekly cadences side by side. Using "Weekly Crypto Pulse" in the header, footer, OG tags, and share text would anchor the brand to a single cadence and make rebranding expensive. Separating the site brand from the artifact cadence prefix decouples navigation chrome from content cadence.

**Scope of change:**
- **Category A (site chrome — changed):** `lib/site.ts` (`SITE_NAME`), `components/layout/footer.tsx`, `components/reports/report-share-block.tsx` share text, `lib/fulfillment-assist.ts` email signatures, `lib/site.test.ts`, `README.md` H1
- **Category B (per-artifact — unchanged):** Report JSON `title` fields, pro-pack document headers, `domain/pro-product.ts` product names, `lib/fulfillment-assist.ts` product name lines (e.g. "Weekly Crypto Pulse Pro — Single Issue")
- **Category C (page copy — deferred to Prompt 8):** `/pro` page headings, `/methodology`, `lib/seo.ts` descriptions
- **Category D (historical docs — unchanged):** `docs/`, `.claude/agents/`, LLM system prompts

**Constants scaffolded for R2.1:** `WEEKLY_TITLE_PREFIX = 'Weekly Crypto Pulse'` and `DAILY_TITLE_PREFIX = 'Daily Crypto Pulse'` exported from `lib/site.ts` for use in per-artifact `<title>` and OG title composition.

---

## Editorial decisions

### Voice register: plainspoken on chrome, sophisticated on reports

**Decision (WCP-108, locked decisions Q12 → 12b, Q2 → 2a):** Site chrome copy uses plainspoken voice — assume the reader is intelligent but not specialized. No unexplained jargon. No advisory framing. Educate, don't advise.

**In-scope chrome (plainspoken):** Homepage, methodology, disclaimer, archive page header, /pro explainer prose, SEO meta descriptions, tier-differentiation usage ladder card, shared product prose in `domain/pro-product.ts` that renders as page copy.

**Out-of-scope (unchanged):** Report body content (`sections` field, weekly narrative), Pro signals package content (thesis checklist, risk review, watchlist levels), Pro-pack deliverables. These stay in sophisticated voice — that is the register the primary audience (intermediate-to-veteran retail) expects from the analytical product.

**Voice rules applied (WCP-108):**
- No unexplained jargon: "regime", "flows", "institutional positioning", "decision memo", "thesis", "continuity workflow", "actionable posture" translated or removed from chrome
- No advisory framing: "you should", "we recommend", "this is a good time to" never appear in chrome copy
- No marketing register: "trusted source", "actionable insights", "cutting-edge analysis" not used
- Concrete over abstract: named data sources (CoinGecko, Alternative.me), explicit cadence (weekly on Mondays, shorter daily updates), plain regime definitions
- AI-assisted drafting explicitly disclosed on the methodology page

**Boundary note:** The Monday weekly's plainspoken opening section (decision 23a, R2.1) is the bridge: chrome-register opening on a sophisticated-register body.

---

## Security decisions

### Security baseline established R2.0

**Decision (WCP-109):** Crypto Pulse maintains a documented security baseline focused on the actual threat surface of a static-first editorial product with manual fulfillment.

**Baseline covers:** secret hygiene (inventory, NEXT_PUBLIC_ review, rotation cadence), dependency security (Dependabot, npm audit in CI, Next.js upgrade to 14.2.35), GitHub Actions hardening (SHA pinning, permission scoping, trigger safety), security headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy), LLM prompt injection defenses (documented in researcher agents), Stripe surface integrity (no webhooks, runtime-gated internal page, no PII in repo), and CodeQL SAST.

**Ongoing review cadence and rotation policies** documented in `docs/operations/security.md`.

**Threat model review trigger:** The threat model is reviewed whenever any new persistent state, authentication system, or third-party integration is added. Such additions are explicitly not planned (the architecture constitution prohibits them), but each would change the threat surface materially.

**Constraint:** Do not add commercial SAST scanners (Snyk, Sonarqube, etc.) beyond CodeQL. They add operational cost and complexity without proportionate benefit for this architecture.

---

## Free/Pro content boundary (locked R2.1)

### No content gating — Pro is additive

**Decision (WCP-134, locked):** Free weekly and daily reports are fully readable on the site. No content is hidden, blurred, truncated, or gated mid-article.

**Pro is additive:** The Pro Pack contains content that does not appear on the free site at all — decision memo, thesis checklist, risk review, and watchlist levels. There is no "preview of Pro content followed by a paywall." Free readers see a complete report; Pro buyers receive additional depth by email.

**The conversion surface is end-of-page:** The paid block appears after the full report content on both weekly and daily pages. Readers complete the free report before seeing any conversion prompt. This is deliberate: the free product must feel complete and respected.

**What is forbidden (enforced by test):**
- Blurred or obscured content in any field of any artifact JSON
- Strings that imply gating: "gated", "paywall", "locked content", "preview only"
- Mid-article CTAs that interrupt the reading experience

**Editorial reasoning:** Readers upgrade because they trust what they've been getting for free, not because they were teased. The free product's quality is the conversion mechanism.

---

## D-05 — Email distribution deferred (Option B1 minimal abstraction) (R2.1.1)

> Updated by D-21 (r2.5.0): Resend replaces Beehiiv, and the Beehiiv code is gone. The architecture constraint below still holds.

**Decision (WCP-150):** Email distribution is disabled via `BEEHIIV_BROADCAST_ENABLED=false`. Pipeline orchestrators are decoupled from any specific ESP via the `EmailSender` interface in `lib/email/email-sender.ts`. Beehiiv-specific code is preserved at `lib/email/beehiiv-email-sender.ts` for future reuse.

**Root cause:** Beehiiv's Send API (programmatic broadcast trigger) is restricted to Enterprise tier. The free/Creator tier supports subscriber management and Beehiiv's own editorial UI, but not API-driven broadcast sends. This was not documented in Beehiiv's public API docs and was only discoverable via a 403 in production.

**Re-enablement options (in order of operator preference):**
1. Upgrade Beehiiv to Enterprise (custom pricing)
2. Migrate to an alternative ESP with a Send API on affordable plans (Resend, Buttondown)
3. Continue deferral indefinitely (current state)

**Architecture constraint:** Do not add ESP-specific send calls directly to pipeline orchestrators. All send calls go through the `EmailSender` interface so the ESP can be swapped without touching orchestration.

**Full checklist:** See `docs/operations/email-distribution.md`.

---

## D-06 — Winners/losers: top-N rule with adaptive section labels (R2.1.1)

**Decision (WCP-153):** Replace the pre-R2.1.1 >5% threshold for including an asset in the winners/losers section with a top-N-by-percent-change rule:
- Daily reports: N=1 (exactly 1 winner + 1 loser, always)
- Weekly reports: N=3 (3+3, always)

Adaptive section labels: on all-positive days (all-loser candidates have positive change), the loser section is labeled "Weakest gainers"; on all-negative days (all-winner candidates have negative change), the winner section is labeled "Smallest losses". Default labels are "Top gainers" and "Biggest losers".

**Rationale:** The threshold rule produced structurally inconsistent output — on quiet days, winners/losers were empty, forcing prose padding and editorial confusion. Top-N always provides context and is editorially honest: the section adapts its label to match the actual market character.

**Single source of truth:** `lib/markets/winners-losers.ts` (`computeMovers`). Schema bump: `daily@1.1 → 1.2`, `weekly@1.2 → 1.3`. Backward compat preserved via validator dispatch.

---

## D-07 — Per-agent LLM configuration (R2.1.1)

> Amended by D-16 (r2.4.0): each `*_LLM` constant now sets the Anthropic model (`model` only; no primary/secondary). The per-script rule is unchanged.

**Decision (WCP-152):** Each pipeline script defines its own `*_LLM` constant specifying primary and secondary providers. The writer, editor, and Sunday digest writer use `primary: 'anthropic'` (Sonnet 4.6); the researcher uses `primary: 'github-models'` (gpt-4o-mini).

**Rationale:** Editorial quality requires Sonnet 4.6. Researcher tasks are structured data gathering, where gpt-4o-mini is sufficient and free (via GITHUB_TOKEN). Separating the config per script makes provider routing explicit and auditable.

**Constraint:** Do not create a global LLM config. Each script's routing must be visible at the call site. If a script's requirements change, update its `*_LLM` constant and document the change here.

**Full routing table and cost projections:** See `docs/operations/model-configuration.md`.

---

## D-08 — LLM numeric override for trillion-scale USD values (R2.2)

**Decision (WCP-207):** After LLM output is parsed in `generateReportInput()`, `snapshot.totalMarketCapUsd` is unconditionally overridden with the raw value from the authoritative CoinGecko `/global` endpoint — the LLM's value is discarded.

**Root cause:** LLMs consistently misplace the decimal point when converting trillion-scale numbers from formatted prompt context (e.g. `"$2.316T"`) back to raw USD integers. The LLM produced `2316000000` (2.3 billion) instead of `2316000000000` (2.3 trillion) — a 1000× error that propagated to the homepage widget, the email broadcast, and the stored artifact.

**Implementation:** `scripts/generate-report-input.ts` — after `parseAndValidate(llmOutput)`, the final output object is constructed as:
```typescript
const finalOutput = {
  ...reportInput,
  snapshot: { ...reportInput.snapshot, totalMarketCapUsd: marketData.totalMarketCapUsd },
  capitalFlows,
  sectionLabels
};
```
`marketData.totalMarketCapUsd` is the raw value fetched from `https://api.coingecko.com/api/v3/global` earlier in the same function — never touched by the LLM.

**Regression test:** `scripts/generate-report-input.test.ts` — "overrides totalMarketCapUsd with CoinGecko global value even when LLM returns a wrong-scale number".

**Constraint:** Never trust LLM output for raw numeric values that represent large-scale financial figures. Any field that requires a trillion-scale integer must be sourced from the authoritative data fetch, not from LLM JSON output. Extend this pattern to any new snapshot fields of the same scale.

---

## D-09 — Dependabot PR triage automation (R2.3)

**Decision (WCP-224):** Dependabot PRs are triaged automatically via two GitHub Actions workflows:
1. `dependabot-triage.yml` — triggers on PR open/reopen by `dependabot[bot]`; classifies the update as patch / minor / major; auto-approves and enables auto-merge for patches; posts a manual-review comment for major updates. **Superseded by D-13:** the workflow no longer approves or merges anything.
2. `dependabot-stuck-ci-watch.yml` — runs Monday 09:00 UTC; flags PRs open >7 days with non-passing CI in a GitHub issue. Since WCP-242 (r2.4.0) there is one tracking issue with a fixed title: the run creates it when a PR gets stuck, updates it every week (with a comment when another PR joins the list) and closes it when no PR is stuck. Before that, every run opened a new issue.

**Companion scripts:** `scripts/dependabot-triage.mjs`, `scripts/dependabot-stuck-ci-watch.mjs`, `scripts/dependabot-stuck-issue.mjs` (Node.js ESM, no added npm dependencies — use `gh` CLI and `node:child_process` only).

**Agent spec:** `.claude/agents/dependabot-triage.md` — for manual triage sweeps or edge cases the automation cannot handle.

**Rationale:** The backlog of Dependabot PRs (#188, #194, #197, #199–#206) grew while the project lacked any automated triage. Manual review of each PR was blocking merge cycles. The automation handles the unambiguous cases (patches) without operator input, surfaces the ambiguous ones (majors, stuck CI) for explicit human decision, and creates an audit trail via GitHub labels and issues.

**Constraint:** The triage workflow must never auto-approve or auto-merge major-version updates. Major bumps require a human to review breaking changes before any merge action. If the version-inference logic in `dependabot-triage.mjs` cannot determine the update type, the PR must be flagged as `dependabot-review-needed` — not approved.

**PR #188 note (postcss bump):** This PR predates the automation and must be triaged manually. Check whether the bumped postcss version is within the Tailwind v4 peer requirement range. If CI passes and it is, approve as minor. See `.claude/agents/dependabot-triage.md` for the full triage checklist.

---

## D-10 — Sunday digest stays disabled (R2.3)

**Decision (R2.3 closeout):** The Sunday digest pipeline remains dormant behind `BEEHIIV_BROADCAST_ENABLED=false`. Do not enable it during or after R2.3.

**Rationale:** The Sunday digest is a week-in-review recap — it summarises the Mon–Sat daily briefings. The upcoming content phase will restructure how reports are generated and what the daily cadence looks like. Enabling the Sunday digest now would mean reworking a subscriber-facing touchpoint within weeks of shipping it, which is wasteful and potentially confusing to subscribers.

**Re-enable condition:** Revisit after the content phase is complete and the report structure it will touch has stabilised. At that point, re-evaluate Option A (week-in-review, current implementation), Option B (weekly teaser), or Option C (keep disabled) with updated context.

**Implementation note:** The pipeline is fully built in `scripts/run-sunday-digest-pipeline.ts` and wired into `daily-pipeline.yml` (fires on `date +%u == 7`). One env var flip — `BEEHIIV_BROADCAST_ENABLED=true` in Vercel — enables it. The `sunday_digest_writer` agent spec is at `.claude/agents/sunday-digest-writer.md`. Note that Beehiiv Send API requires Enterprise tier (see D-05).

**Constraint:** Do not enable the digest in any environment without first resolving the content phase.

**Update (r2.5.0, WCP-251):** The digest has its own switch, the repository variable `SUNDAY_DIGEST_ENABLED`, so turning on the daily and weekly emails does not turn it on. While it is off, no model call is made.

---

## D-11 — Fulfillment ledger deferred, not rejected (R2.3)

**Decision (R2.3 closeout):** `data/fulfillments.jsonl` (an append-only local fulfillment audit trail) will not be built during R2.3. The decision is a deferral, not a rejection.

**Rationale:** The R2.3 Stripe/fulfillment audit found that Monthly Bundle continuity tracking is the weakest point in the current manual-fulfillment model — it becomes unreliable around ~10 concurrent subscribers (no record of which weeks a given buyer has received). However, with zero customers today and an open question about whether to move to automated subscriptions with programmatic delivery, building a manual-fulfillment audit trail now risks building for a model that may be replaced before it matters.

**Re-examine condition:** Before the first Monthly Bundle sale, or as part of any subscription architecture work — whichever comes first. At that point, choose between: (a) append-only `data/fulfillments.jsonl` (no infrastructure, commitable audit trail); (b) Stripe metadata on PaymentIntents (`fulfilled: true`, `deliveryDate`); or (c) a proper database if volume warrants it.

**Constraint:** If Monthly Bundle sales begin before a fulfillment ledger is in place, the operator must maintain a manual spreadsheet tracking which weeks each buyer is owed. Do not assume Stripe's payment log is sufficient for multi-delivery products.

---

## D-12 — Workflow naming consolidation deferred to content phase (R2.3)

**Decision (R2.3 closeout):** The naming inconsistency between `data/dailies/` (where daily artifacts live) and `data/reports/` (where weekly report JSONs live) — and the related inconsistency in the artifact loading layer — is deferred into the content phase rather than addressed in R2.3.

**Rationale:** The content phase will restructure report generation and will touch these paths regardless. Path renames are also the bug class that caused the v2.1.3 and v2.1.4 hotfixes (a path mismatch that only manifested in production). Doing the rename once, carefully, alongside the work that already has to touch these paths is safer than doing it twice with an intermediate broken state. Doing it in isolation now adds risk for a cosmetic benefit.

**Constraint:** Until the content phase consolidates these paths, do not add new code that introduces a third naming convention for the same concepts. Use `data/dailies/` for daily artifacts and `data/reports/` for weekly report JSONs, consistent with existing code.

---

## D-13 — GitHub Actions never approves or merges PRs (supersedes the approve/auto-merge part of D-09)

> Amended by D-15 (2026-12-15): "the operator merges manually" means that no merge happens without the operator's explicit yes. After that yes, an agent working for the operator may perform the merge. The GitHub Actions workflows still never approve or merge.

**Decision (operator, 2026-12-14):** The Dependabot triage workflow does not approve pull requests and does not enable auto-merge. For every Dependabot PR it only (1) applies an update-type label, (2) posts one triage comment — technical context plus a plain-language summary, with optional AI risk research — and (3) emails the operator the first time the PR is triaged. The operator reviews and merges manually.

**Rationale:** Approval by `GITHUB_TOKEN` never worked ("GitHub Actions is not permitted to approve pull requests"), so patch/minor PRs piled up unmerged while looking "handled". Enabling that repository setting would let any workflow approve PRs, and supply-chain attacks often ship as patch releases. The operator's explicit yes on each PR is the control; the automation informs, it does not decide.

**Implementation constraints:**
- Workflow permissions are `contents: read` and `pull-requests: write` — no write access to code.
- The triage job checks out the PR's **base** commit, so the script and its dependencies never come from the update being triaged. `nodemailer` is pinned to an exact version and installed with `--ignore-scripts`.
- Runs triggered by Dependabot receive only **Dependabot secrets**. `ANTHROPIC_API_KEY`, `OPERATOR_EMAIL`, `GMAIL_USER` and `GMAIL_APP_PASSWORD` must be configured under Settings → Secrets and variables → Dependabot, or the email and AI research are skipped.
- One email per PR: re-runs on `reopened` / `synchronize` update the existing comment (found by author `github-actions[bot]` + marker) and do not email again. If the first email fails, it is not retried; the comment and label remain.

**Re-examine condition:** Reconsider auto-merge only when all of these hold: `main` requires green CI before merge, the operator email has been verified in production, and Dependabot uses a `cooldown` of at least 7 days for patch updates.

---

## D-14 — Pipelines are started by a Vercel Cron Job, not by GitHub's scheduler

**Decision (operator, 2026-12-15):** The daily pipeline must publish in the morning (06:00 UTC, as agreed in R2.1) and the weekly report on Monday morning. A Vercel Cron Job (`vercel.json`, `0 6 * * *`) calls `/api/cron/dispatch-pipelines`, which starts `daily-pipeline.yml` every day and `weekly-report-automation.yml` on Mondays through the GitHub `workflow_dispatch` API. The workflows keep their own `schedule` trigger as a backup.

**Rationale:** GitHub documents that the `schedule` event can be delayed under load and that queued scheduled runs can be dropped. In practice the 06:00 UTC daily started many hours late (often in the evening) and some days were dropped, which breaks the "morning edition" promise. A `workflow_dispatch` starts within seconds of the request.

**Implementation constraints:**
- The route only accepts `Authorization: Bearer $CRON_SECRET` (sent by Vercel Cron) and compares it in constant time.
- `GITHUB_DISPATCH_TOKEN` is a fine-grained token limited to this repository with only **Actions: read and write**. Both variables are stored in Vercel as Secret-type environment variables (Production only).
- Idempotency: each workflow first checks the latest `main`. If the artifact for the day (`data/dailies/<date>-*`) or the week (`data/reports/<monday>-*`) already exists, the run skips itself, so the backup schedule never publishes twice. An explicit `target_date` (daily) or `force` (weekly) input bypasses the check.
- Both workflows use a concurrency group that queues, so a second run waits for the first and then sees its artifact.
- On the Vercel Hobby plan a daily cron may fire at any minute within the scheduled hour (06:00–06:59 UTC); that is still a morning edition.
- If the 06:00 run publishes the artifact and then fails to email it, the backup run skips the generation and tries the email again (D-21).

**Re-examine condition:** If Vercel Cron becomes unreliable or its plan limits change, or if GitHub's scheduler is punctual again for several months.

---

## D-15 — Exceptions to the release-branch flow: Dependabot and hotfixes

**Decision (operator, 2026-12-15):** Normal work follows the release-branch flow in `CLAUDE.md` (`WCP-###` → `release/rX.Y.Z` → operator-reviewed PR to `main`). There are two exceptions, and both open PRs straight to `main`:
1. **Dependabot PRs.** Dependabot targets `main`. Triage follows D-13: label, comment and email.
2. **Hotfixes.** An urgent fix that cannot wait for the current release. Examples: a critical security advisory, production down, a pipeline that stopped publishing.

**Merges to `main` (all PRs: release, Dependabot, hotfix):** every merge needs the operator's explicit yes on that specific PR, so that the operator always gets the chance to review the change. A yes covers that PR only. After it, an agent working for the operator (for example Claude Code) may perform the merge as the operator's extension. It pins the merge to the reviewed head commit and merges only with green CI. The GitHub Actions workflows never approve or merge (D-13).

**Hotfix rules:**
- Branch name `hotfix/HF-###-<short-slug>`. `HF-###` is a separate counter that never resets, so the project history shows how many hotfixes there were.
- PR title starts with `hotfix(HF-###):`. The operator is notified (the PR link is enough to review it from a phone).
- Every hotfix gets an entry in `docs/operations/hotfix-log.md`: what broke, the root cause, the fix, and the lesson learned.
- After the merge, bring `main` into the current release branch (sync PR) so that the release contains the fix.
- The app version does not change for a hotfix. The fix ships with the next release, and its notes list the `HF-###` items.

**Rationale:** Urgent fixes should not wait for a release, but they should stay visible and countable, and each one should leave a written lesson.

**Re-examine condition:** If hotfixes become frequent (for example more than one per release), the release cadence or the CI checks need to change.

---

## D-16 — Anthropic is the only LLM provider; model chosen per script (r2.4.0)

**Decision (operator, 2026-12-16; editor model revised 2026-12-17):** The pipeline uses one LLM provider, Anthropic. GitHub Models is removed from the code, the workflows and the docs. Each script sets its model in its own `*_LLM` constant (D-07), and the Anthropic provider sends that model unchanged:
- Daily researcher (`generate-daily-input.ts`): **Claude Haiku 4.5**.
- Daily editor (`review-daily-report.ts`), daily writer (`generate-daily-report.ts`), weekly report (`generate-report-input.ts`, which writes the full published report in one call) and Sunday digest writer: **Claude Sonnet 4.6**.

**Rationale:** GitHub retired GitHub Models on 2026-07-30. Since then every researcher call failed, spent about 13 minutes in retries and then fell back to Anthropic, which already ran every call. Keeping a dead provider cost run time and hid the real dependency. Anthropic is paid from prepaid credit, so cost per run matters: Haiku 4.5 costs a third of Sonnet 4.6 per token ($1/$5 vs $3/$15 per million input/output tokens) and is enough for structured extraction. Writers stay on Sonnet 4.6 because editorial quality was the reason for D-07.

**Why the editor stays on Sonnet (operator, 2026-12-17):** The plan was to run the editor on Haiku 4.5 too, with a target of at least 30% lower cost per daily run. Three test dailies with Haiku as researcher and editor cost $0.076 each against $0.113–0.116 for the all-Sonnet baseline (−33 to −35%). But the Haiku editor approved all three in the first round although the drafts had factual errors: an internal contradiction about which asset fell more, and historical comparisons with no source. The operator chose quality over the cost target. With only the researcher on Haiku, the measured saving is about 11% per one-round daily (about 4% on a three-round day).

**Implementation constraints:**
- `LlmProvider` is `'anthropic'`; `LlmModel` lists the models in use. `callLlm` retries with the D-03 backoff and has no cross-provider fallback.
- The provider logs one `"event":"usage"` line (model, input and output tokens) per call, so the cost of a run can be summed from the workflow log.
- Workflows no longer request the `models: read` permission, and LLM steps no longer receive `GITHUB_TOKEN`.
- `npm run smoke:llm` checks every model in use.
- Cost per run is checked from the usage lines against list prices. The original target (at least 30% lower) is not met with the editor on Sonnet; see above.

**Re-examine condition:** If the Haiku researcher's output is observably worse (missed or invented catalysts), move it back to Sonnet 4.6. To cut cost further, test a cheaper editor against the same drafts and check whether it catches the errors the Sonnet editor catches before switching. Revisit when a newer model offers a better price for the same quality, or if Anthropic becomes unreliable enough that a second provider is worth its cost.

---

## D-17 — What a version number means (r2.4.0)

**Decision (operator, 2026-12-23):** Releases are numbered `X.Y.Z`, read from the reader's side, because nobody consumes this project as a library:
- **Major (X)** — something breaks for the reader or the business model changes. Examples: a paywall, subscriptions, content that stops being free, URLs that stop working.
- **Minor (Y)** — new features and improvements that take nothing away. Example: r2.4.0.
- **Patch (Z)** — maintenance only: fixes, dependencies, docs. Small visible additions are acceptable. Example: r2.3.1.

**Rationale:** r2.3.1, r2.4.0 and 3.0 were planned side by side and there was no written rule for which change belongs where. The number should tell the operator and readers how much changes.

**Implementation constraints:**
- The release branch is `release/rX.Y.Z`. The tag is `vX.Y.Z`, created on `main` after the merge. `package.json` carries the same number, updated in the release's docs WCP.
- Every release has notes in `docs/releases/RX.Y.Z-release-notes.md`.
- A hotfix does not change the version (D-15); it ships in the notes of the next release.
- A new artifact schema version (D-02) does not by itself require a major release, because old artifacts stay valid.

**Re-examine condition:** If someone starts to depend on this project programmatically (a public API or data feed), breaking changes to that interface become major too.

---

## D-18 — The daily covers the previous UTC day (r2.4.0)

**Decision (operator, 2026-12-16):** The daily is a morning paper. The run that starts around 06:00 UTC covers the previous UTC day, and that day is the artifact's date (`publishedAt` and the slug prefix). The run on 2026-12-18 publishes the daily for 2026-12-17.

**Rationale:** Before this, the 06:00 run was dated the day it ran, but 18 of the 24 hours its figures covered and most of its news belonged to the day before, so the date and the content did not match. Dating the daily by the day it covers makes the archive honest and fits the "morning edition" promise of D-14.

**Implementation constraints:**
- `lib/daily/target-date.ts` resolves the day: `DAILY_TARGET_DATE` when set, otherwise the previous UTC day. Every daily script uses it.
- The workflow targets the previous UTC day. A scheduled run that GitHub starts after midnight UTC still belongs to the previous day's slot, so it targets the day before that slot. An explicit `target_date` input is the covered day and bypasses the idempotency check (D-14).
- News is limited to items published during the covered day (00:00–24:00 UTC).
- Market data (prices, 24h changes, market cap, dominance, Fear & Greed) is still a snapshot taken when the run starts. At 06:00 UTC the "24h" window is 06:00 to 06:00, so it overlaps the covered day by 18 hours, not all 24. The prompts say so; the writer must not present those figures as the exact close of the day.
- Writer and editor prompts treat the covered day in the past tense; prose that calls it "today" fails the editor's Factual Traceability check.
- Daily pages show "Covers <date> (UTC)" instead of "Published <date>". The schema is unchanged.
- **Switch-over:** the last daily before this change is dated the day it ran. The first run after the deploy targets that same date, finds it, and skips, so there is no new daily on that one morning. No date is published twice.

**Re-examine condition:** If readers need exact day-close figures (for example for a price table), take them from a historical price endpoint instead of the live snapshot.

---

## D-19 — Checkout paused until release 3.0 decides the paid model (r2.4.0)

> Updated by D-22 (r2.5.0): the disabled buttons became a waitlist. Checkout is still paused.

**Decision (operator, 2026-12-16):** Paid checkout is paused. Both Stripe Payment Links (Weekly Pro single issue and Monthly Bundle) are deactivated in Stripe, and the site no longer renders any link to them. Every former buy CTA (home page, `/pro`, and the end-of-report block on weekly and daily pages) is now a disabled grey button with no link, followed by the note: "Premium plans — coming soon. We're building deeper analysis for readers who want more." Prices are no longer shown anywhere on the site. The checkout stays paused until release 3.0 decides the paid model.

**Rationale:** The paid model is being reconsidered as a whole in release 3.0: one-time purchases vs. subscriptions, what stays free and what becomes paid, and how fulfilment is tracked (see D-11). Taking money for a product whose format may change soon would create obligations the new model might not honour. Pausing is reversible and keeps the free product unchanged.

**Implementation constraints:**
- No page may render a `buy.stripe.com` link; the e2e smoke test builds the site with test Payment Link values set and checks that none of them appears in the HTML.
- The `STRIPE_PAYMENT_LINK_WEEKLY_PRO` and `STRIPE_PAYMENT_LINK_MONTHLY_BUNDLE` environment variables may stay configured; nothing renders them while checkout is paused.
- Copy must not promise that free content stays free, and must not announce that it will become paid. That choice belongs to release 3.0.
- The WCP-134 rule still applies: no gating language ("gated", "paywall", "locked content", "preview only") and no content hidden from free readers.
- The `/pro` page still describes what the Pro Pack contains. Payment-flow copy (pay through Stripe, delivery within 24 hours, "no subscription") was removed because it describes a checkout that is not available.

**Re-examine condition:** When release 3.0 decides the paid model. Re-enabling checkout means new or reactivated Payment Links (or another checkout), new CTA copy and prices, and an update to this entry.

---

## D-20 — Weekly npm audit on main (r2.4.0)

**Decision (operator, 2026-12-16):** A scheduled workflow, `weekly-npm-audit.yml`, audits the lockfile on `main` every Wednesday at 07:41 UTC and can also be started by hand. It fails on any high or critical advisory in the whole dependency tree and emails the operator through the existing pipeline-failure email. Moderate and low advisories are listed in the run summary but do not fail the run. CI keeps its own audit on every PR (production dependencies, high and above).

**Rationale:** HF-001: a critical Next.js advisory sat in production for a month because nothing turned red. The CI audit only runs when a PR is opened, so a new advisory against code that is not changing goes unseen. The Dependabot npm updater is also broken on GitHub's side (`ERR_REQUIRE_ESM`), so it cannot be relied on to raise security PRs. A weekly audit is the safety net.

**Implementation constraints:**
- The audit reads `package-lock.json` only (`npm audit --package-lock-only`): no install and no install scripts.
- It covers dev dependencies too, because build and pipeline tooling runs in Actions next to the pipeline secrets.
- The failure email never fails the job itself (same script as the pipelines). The notifier installs `nodemailer` in a temporary folder.
- The job uses GitHub's scheduler, not Vercel Cron: D-14 does not apply, because a delay of a few hours does not matter for a weekly check.
- No issue is opened for a failure: this is a public repository and security notices do not go there.

**Re-examine condition:** When the Dependabot npm updater works again or another updater (such as Renovate) raises security PRs reliably, or if the weekly run is too noisy.

**Update (2026-12-23):** The npm updater is opening PRs again (#345, #346). The weekly audit stays: a PR that is raised but not merged is how HF-001 happened.

---

## D-21 — Resend replaces Beehiiv (r2.5.0, updates D-05)

**Decision (operator, 2026-12-28):** Resend handles newsletter signup, confirmation and sends. Beehiiv is removed. There was no list to migrate.

**Rationale:** Beehiiv allows sending through its API only on the Enterprise tier (D-05). Resend allows it on the free plan, and a live test delivered a real broadcast (WCP-249).

**Implementation constraints:**
- **Double opt-in.** The form only sends a confirmation email. The address joins the list after the person opens the link and presses a button. Opening the link is not enough, because mail scanners open links by themselves.
- **No database.** The confirmation link carries the signup, encrypted with `SIGNUP_TOKEN_SECRET`, and works for 48 hours. No address is readable in a URL. The code is part of the path, not a query parameter, because logins and link cleaners can drop parameters.
- The form never says whether an address is already on the list.
- **Abuse limits:** a per-IP rate limit in the Vercel Firewall on `POST /api/subscribe`, a hidden field that only bots fill in, and at most one confirmation email per address and choice every 10 minutes. Resend's free plan stops at 100 emails per day in total.
- One Resend segment, `Newsletter`, holds every subscriber. The `Daily email` topic is opt-in; the weekly report goes to everybody in the segment.
- `signup_source` records where the visit came from: `utm_source`, else the referring site, else `direct`. It is read from the page and never stored in the browser.
- Newsletter emails are a short summary with a link, not the full report.
- **Sending (WCP-251).** The pipelines email an edition after the commit, and only once its page is online. If the page is not online within 10 minutes, nothing is sent and the operator gets the failure email. Each edition is sent once (`daily-<date>`, `weekly-<date>`). Editions older than 2 days (daily) or 6 days (weekly) and the "markets are quiet" placeholder are never emailed.
- Nothing is sent until the repository variable `NEWSLETTER_SEND_ENABLED` is `true`.

**Re-examine condition:** When the list nears the free plan's 1,000 contacts, or signups near its 100 emails per day.

---

## D-22 — A Pro waitlist before checkout (r2.5.0, complements D-19)

**Decision (operator, 2026-12-29):** `/pro` takes email addresses for a waitlist, and the block at the end of every report links to it. Checkout stays paused (D-19). The page no longer presents Single Issue and Monthly Bundle.

**Rationale:** The disabled "Coming soon" buttons lost everybody who was interested. A waitlist shows how much interest there is before the paid model is built.

**Implementation constraints:**
- The form asks for an email address only: no price and no payment.
- The first 100 people to buy Pro get a founding discount. The page says that joining the waitlist does not reserve a place.
- The waitlist is its own Resend segment, `Pro waitlist`. Joining it never subscribes anybody to the newsletter, or the other way round. Somebody who unsubscribed from everything and comes back rejoins only the list they ask for.
- It uses the signup endpoint, double opt-in and abuse limits of D-21.
- The D-19 copy rules still apply: say that the reports are free, not that they will stay free.

**Re-examine condition:** When checkout opens, or if few people have joined after three months.

---

## D-27 — Visitors land on the reports (r2.5.0)

**Decision (operator, 2026-12-28):** The home page is removed. `/` redirects to `/reports`, which opens with a one-line introduction and the 20 latest reports. Older ones are at `/reports/archive`.

**Rationale:** The reports are the product, and the home page put a sales pitch before them. Nielsen Norman Group recommends real, recent content on the first page and a short line that says what the site is. No study was found that proves a list raises readership, so this is a bet to measure.

**Implementation constraints:**
- The redirect is temporary (307), so it can be undone. Query parameters such as `utm_source` are kept.
- `/reports` is the canonical address and carries the site title and description. `/` is not in the sitemap.
- The first report must be visible without scrolling on a 393 × 852 screen.
- The newsletter form sits after the third report.

**Re-examine condition:** After four weeks of data: if fewer visitors open a report than before, reconsider the landing page. If it holds, make the redirect permanent (308).
