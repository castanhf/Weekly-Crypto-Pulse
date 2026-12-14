/**
 * Pure builder for the pipeline-failure operator email.
 * Kept apart from notify-pipeline-failure.mjs so tests never load nodemailer.
 */

/**
 * @param {{ pipelineName: string; runUrl: string; eventName?: string; targetDate?: string; now?: Date }} input
 * @returns {{ subject: string; text: string }}
 */
export function buildFailureEmail({ pipelineName, runUrl, eventName, targetDate, now = new Date() }) {
  const when = now.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  return {
    subject: `[WCP] ${pipelineName} failed${targetDate ? ` (${targetDate})` : ''}`,
    text: [
      `The "${pipelineName}" workflow failed at ${when}.`,
      eventName ? `Trigger: ${eventName}` : '',
      targetDate ? `Target date: ${targetDate}` : '',
      '',
      'Nothing was published for this run. Open the run, find the first red step and read its log:',
      runUrl,
    ]
      .filter((line, i, all) => line !== '' || all[i - 1] !== '')
      .join('\n'),
  };
}
