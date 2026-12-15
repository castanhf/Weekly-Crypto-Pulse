import { timingSafeEqual } from 'node:crypto';

/**
 * Starts the daily (and, on Mondays, the weekly) GitHub Actions pipelines
 * through the workflow_dispatch API.
 *
 * GitHub's own `schedule` trigger runs hours late under load, so a Vercel
 * Cron Job calls this at 06:00 UTC instead (D-14). The workflows keep their
 * `schedule` trigger as a backup and skip themselves when the artifact for
 * the day already exists.
 */

export const GITHUB_REPOSITORY = 'castanhf/Weekly-Crypto-Pulse';
export const DISPATCH_REF = 'main';
export const DAILY_WORKFLOW = 'daily-pipeline.yml';
export const WEEKLY_WORKFLOW = 'weekly-report-automation.yml';

/** Workflows to start for a given moment: the daily every day, the weekly on Mondays (UTC). */
export function workflowsFor(now: Date): string[] {
  const isMondayUtc = now.getUTCDay() === 1;
  return isMondayUtc ? [DAILY_WORKFLOW, WEEKLY_WORKFLOW] : [DAILY_WORKFLOW];
}

/** True when the Authorization header carries `Bearer <secret>`. Constant-time compare. */
export function isAuthorizedCronRequest(authHeader: string | null, secret: string | undefined): boolean {
  if (!secret || !authHeader) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authHeader);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export interface DispatchResult {
  workflow: string;
  ok: boolean;
  status: number;
}

type FetchLike = (input: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'status'>>;

/** POSTs one workflow_dispatch per workflow. Never throws: failures are returned per workflow. */
export async function dispatchWorkflows(
  workflows: string[],
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<DispatchResult[]> {
  const results: DispatchResult[] = [];
  for (const workflow of workflows) {
    const url = `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/${workflow}/dispatches`;
    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ref: DISPATCH_REF }),
        cache: 'no-store',
      });
      results.push({ workflow, ok: response.ok, status: response.status });
    } catch {
      results.push({ workflow, ok: false, status: 0 });
    }
  }
  return results;
}
