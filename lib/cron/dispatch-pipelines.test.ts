import { describe, expect, it, vi } from 'vitest';
import {
  DAILY_WORKFLOW,
  WEEKLY_WORKFLOW,
  dispatchWorkflows,
  isAuthorizedCronRequest,
  workflowsFor,
} from './dispatch-pipelines';

describe('workflowsFor', () => {
  it('starts only the daily on a non-Monday', () => {
    expect(workflowsFor(new Date('2026-12-15T06:00:00Z'))).toEqual([DAILY_WORKFLOW]); // Tuesday
  });

  it('starts the daily and the weekly on a Monday (UTC)', () => {
    expect(workflowsFor(new Date('2026-12-14T06:00:00Z'))).toEqual([DAILY_WORKFLOW, WEEKLY_WORKFLOW]);
  });
});

describe('isAuthorizedCronRequest', () => {
  it('accepts the exact bearer secret', () => {
    expect(isAuthorizedCronRequest('Bearer s3cret-value-123456', 's3cret-value-123456')).toBe(true);
  });

  it('rejects a wrong, missing or differently sized header', () => {
    expect(isAuthorizedCronRequest('Bearer wrong-value-1234567', 's3cret-value-123456')).toBe(false);
    expect(isAuthorizedCronRequest(null, 's3cret-value-123456')).toBe(false);
    expect(isAuthorizedCronRequest('Bearer short', 's3cret-value-123456')).toBe(false);
  });

  it('rejects everything when no secret is configured', () => {
    expect(isAuthorizedCronRequest('Bearer ', undefined)).toBe(false);
    expect(isAuthorizedCronRequest('Bearer ', '')).toBe(false);
  });
});

describe('dispatchWorkflows', () => {
  it('posts one dispatch per workflow to main and reports each status', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce({ ok: true, status: 204 }).mockResolvedValueOnce({ ok: false, status: 422 });
    const results = await dispatchWorkflows([DAILY_WORKFLOW, WEEKLY_WORKFLOW], 'tok', fetchImpl);

    expect(results).toEqual([
      { workflow: DAILY_WORKFLOW, ok: true, status: 204 },
      { workflow: WEEKLY_WORKFLOW, ok: false, status: 422 },
    ]);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.github.com/repos/castanhf/Weekly-Crypto-Pulse/actions/workflows/daily-pipeline.yml/dispatches');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ ref: 'main' });
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('turns a network error into a failed result instead of throwing', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('network down'));
    await expect(dispatchWorkflows([DAILY_WORKFLOW], 'tok', fetchImpl)).resolves.toEqual([
      { workflow: DAILY_WORKFLOW, ok: false, status: 0 },
    ]);
  });
});
