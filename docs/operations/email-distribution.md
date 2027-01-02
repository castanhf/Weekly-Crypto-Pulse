# Email Distribution

Resend sends every newsletter (D-21). Signup and confirmation are described in `security.md` and D-21; this page covers the automatic daily and weekly emails.

## How an edition is sent

1. The pipeline generates the edition, commits it and pushes it to `main`. Vercel then publishes the site.
2. The workflow's last step runs `npm run send:newsletter -- daily|weekly YYYY-MM-DD`.
3. The script waits until the page answers with 200, checking every 15 seconds for up to 10 minutes.
4. It creates one Resend broadcast, named `daily-<date>` or `weekly-<date>`, and sends it.

| Email | Goes to | Layout |
|---|---|---|
| Weekly | Everybody in the `Newsletter` segment | `compose-weekly-email.ts` |
| Daily | People in that segment who chose the `Daily email` topic | `compose-daily-email.ts` |
| Sunday digest | Off (D-10) | `compose-sunday-digest.ts` |

Both use `lib/email/newsletter-layout.ts`. The daily is built from the published briefing, with no extra model call.

## What is never sent

- The same edition twice: a broadcast name is used once, so a re-run is safe.
- Old editions: a daily more than 2 days old or a weekly more than 6 days old.
- The "markets are quiet" placeholder.
- Anything from a branch other than `main`.

## Switches

Both are repository variables in GitHub (Settings → Secrets and variables → Actions → Variables). Any value other than `true` means off.

| Variable | Controls |
|---|---|
| `NEWSLETTER_SEND_ENABLED` | Daily and weekly emails |
| `SUNDAY_DIGEST_ENABLED` | Sunday digest. Keep off (D-10) |

To stop all emails, set `NEWSLETTER_SEND_ENABLED` to `false`. Publishing is not affected.

## When something fails

The report is already published, so only the email is missing. The operator gets the pipeline failure email, and the backup run at 06:23 UTC tries the send again. To retry by hand, start the workflow again on `main` with no inputs: it skips the generation and sends only what is missing.

## Checks

- `Resend live test` workflow: sends one real broadcast to the operator and proves that a repeat is blocked.
- Limits of the free plan: 1,000 contacts, 3 segments, 100 transactional emails per day (confirmations).

## Weekly numbers for the operator

The `Weekly numbers` workflow emails the operator every Monday at about 09:17 UTC. Start it by hand to get the email sooner (at most one per UTC day). It shows:

- Active readers and waitlist names, how many are new, and where the new ones came from (the `signup_source` saved with each contact).
- The estimated cost and the editor rounds of each report, read from the pipeline logs of the last 7 days. A daily that the editor never approved is marked.

Workflow logs are public, so the script never prints the numbers. To measure a link you share, add `?utm_source=name` to it.

## Changing the service

The pipelines only know the `EmailSender` interface (`lib/email/email-sender.ts`, D-05). Add a class that implements it and use it in `scripts/send-newsletter.ts` and `scripts/run-sunday-digest-pipeline.ts`.
