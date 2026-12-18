import { describe, expect, it } from 'vitest';

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — no declaration file for .mjs; types are asserted below
import * as mod from './pipeline-failure-email.mjs';

const { buildFailureEmail } = mod as {
  buildFailureEmail: (i: {
    pipelineName: string;
    runUrl: string;
    eventName?: string;
    targetDate?: string;
    nextStep?: string;
    now?: Date;
  }) => { subject: string; text: string };
};

const now = new Date('2026-12-14T21:08:00Z');

describe('buildFailureEmail', () => {
  it('names the pipeline, date and run link', () => {
    const { subject, text } = buildFailureEmail({
      pipelineName: 'Daily Pipeline',
      runUrl: 'https://github.com/o/r/actions/runs/1',
      eventName: 'schedule',
      targetDate: '2026-12-14',
      now,
    });
    expect(subject).toBe('[WCP] Daily Pipeline failed (2026-12-14)');
    expect(text).toContain('failed at 2026-12-14 21:08 UTC');
    expect(text).toContain('Trigger: schedule');
    expect(text).toContain('Target date: 2026-12-14');
    expect(text).toContain('https://github.com/o/r/actions/runs/1');
  });

  it('omits optional fields cleanly', () => {
    const { subject, text } = buildFailureEmail({ pipelineName: 'Weekly report automation', runUrl: 'u', now });
    expect(subject).toBe('[WCP] Weekly report automation failed');
    expect(text).not.toContain('Trigger:');
    expect(text).not.toContain('Target date:');
    expect(text).not.toMatch(/\n\n\n/);
  });

  it('uses nextStep instead of the "Nothing was published" line', () => {
    const { text } = buildFailureEmail({
      pipelineName: 'Weekly npm audit',
      runUrl: 'https://github.com/o/r/actions/runs/2',
      nextStep: 'npm audit found a high or critical advisory. Open the run summary:',
      now,
    });
    expect(text).toContain('npm audit found a high or critical advisory. Open the run summary:');
    expect(text).not.toContain('Nothing was published');
    expect(text).toContain('https://github.com/o/r/actions/runs/2');
  });
});
