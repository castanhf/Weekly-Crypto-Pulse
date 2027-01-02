import type { EmailTeaser } from '../../domain/report';
import { assertArray, assertRecord, assertString } from './json-assertions';

/** Hard limits in characters. The prompt asks for less, so small overshoots still pass. */
export const EMAIL_TEASER_LIMITS = { subject: 60, hook: 140, lead: 45, detail: 80 } as const;

export const EMAIL_TEASER_INSIDE_COUNT = 3;

const assertShortString = (value: unknown, path: string, max: number): string => {
  const text = assertString(value, path).trim();
  if (text.length > max) {
    throw new Error(`Invalid report data at "${path}": ${text.length} characters, the limit is ${max}.`);
  }
  return text;
};

export const parseEmailTeaser = (value: unknown): EmailTeaser => {
  const teaser = assertRecord(value, 'emailTeaser');
  const inside = assertArray(teaser.alsoInside, 'emailTeaser.alsoInside');
  if (inside.length !== EMAIL_TEASER_INSIDE_COUNT) {
    throw new Error(`Invalid report data at "emailTeaser.alsoInside": expected ${EMAIL_TEASER_INSIDE_COUNT} items, got ${inside.length}.`);
  }

  return {
    subject: assertShortString(teaser.subject, 'emailTeaser.subject', EMAIL_TEASER_LIMITS.subject),
    hook: assertShortString(teaser.hook, 'emailTeaser.hook', EMAIL_TEASER_LIMITS.hook),
    alsoInside: inside.map((entry, index) => {
      const path = `emailTeaser.alsoInside[${index}]`;
      const item = assertRecord(entry, path);
      return {
        lead: assertShortString(item.lead, `${path}.lead`, EMAIL_TEASER_LIMITS.lead),
        detail: assertShortString(item.detail, `${path}.detail`, EMAIL_TEASER_LIMITS.detail)
      };
    })
  };
};
