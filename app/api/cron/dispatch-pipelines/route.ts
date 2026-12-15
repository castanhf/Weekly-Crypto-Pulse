import {
  dispatchWorkflows,
  isAuthorizedCronRequest,
  workflowsFor,
} from '@/lib/cron/dispatch-pipelines';

// Called by the Vercel Cron Job in vercel.json (06:00 UTC). Vercel sends
// `Authorization: Bearer $CRON_SECRET`; anything else gets 401.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  if (!isAuthorizedCronRequest(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const token = process.env.GITHUB_DISPATCH_TOKEN;
  if (!token) {
    console.error('[cron] GITHUB_DISPATCH_TOKEN is not set; pipelines not started.');
    return Response.json({ error: 'Dispatch token not configured' }, { status: 500 });
  }

  const results = await dispatchWorkflows(workflowsFor(new Date()), token);
  for (const r of results) {
    console.log(`[cron] ${r.workflow}: ${r.ok ? 'dispatched' : 'FAILED'} (HTTP ${r.status})`);
  }

  const allOk = results.every((r) => r.ok);
  return Response.json({ results }, { status: allOk ? 200 : 502 });
}
