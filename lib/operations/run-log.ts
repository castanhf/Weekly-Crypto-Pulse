import { USD_PER_MILLION_TOKENS, isPricedModel } from '../llm/prices';

export type EditionRun = Readonly<{
  kind: 'daily' | 'weekly';
  date: string;
  costUsd: number;
  /** Editor rounds. 0 for the weekly report, which has no editor. */
  rounds: number;
  approved: boolean;
  placeholder: boolean;
}>;

type UsageLine = Readonly<{ requestId?: string; model: string; inputTokens: number; outputTokens: number }>;

const USAGE_LINE = /\{[^\n]*"event":"usage"[^\n]*\}/g;
const EDITION = /^(daily|weekly)-(?:[a-z-]+-)?(\d{4}-\d{2}-\d{2})/;
const PLACEHOLDER = /\[daily-placeholder\] Generating placeholder artifact for (\d{4}-\d{2}-\d{2})/g;
const ROUND = /^daily-review-.*-r(\d+)$/;

const costOf = ({ model, inputTokens, outputTokens }: UsageLine): number => {
  if (!isPricedModel(model)) {
    throw new Error(`No price for model "${model}". Add it to lib/llm/prices.ts.`);
  }
  const price = USD_PER_MILLION_TOKENS[model];
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
};

/**
 * Reads the cost and the editor rounds of each edition from workflow logs. Logs of
 * several runs can be joined: a run that was repeated adds to the cost of its edition.
 */
export const readEditionRuns = (logs: string): ReadonlyArray<EditionRun> => {
  const editions = new Map<string, EditionRun>();

  // A day without data ships a placeholder and may not have called the model at all.
  for (const [, date] of logs.matchAll(PLACEHOLDER)) {
    if (date) {
      editions.set(`${date} daily`, { kind: 'daily', date, costUsd: 0, rounds: 0, approved: false, placeholder: true });
    }
  }

  for (const [line] of logs.matchAll(USAGE_LINE)) {
    const usage = JSON.parse(line) as UsageLine;
    const [, kind, date] = EDITION.exec(usage.requestId ?? '') ?? [];
    if ((kind !== 'daily' && kind !== 'weekly') || !date) {
      continue;
    }

    const key = `${date} ${kind}`;
    const edition = editions.get(key);
    editions.set(key, {
      kind,
      date,
      costUsd: (edition?.costUsd ?? 0) + costOf(usage),
      rounds: Math.max(edition?.rounds ?? 0, Number(ROUND.exec(usage.requestId ?? '')?.[1] ?? 0)),
      approved: kind === 'daily' && logs.includes(`[daily-review] APPROVED: ${date}`),
      placeholder: edition?.placeholder ?? false
    });
  }

  return [...editions.values()].sort((a, b) => `${a.date} ${a.kind}`.localeCompare(`${b.date} ${b.kind}`));
};
