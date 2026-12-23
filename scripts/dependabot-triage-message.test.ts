import { describe, expect, it } from 'vitest';

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — no declaration file for .mjs; types are asserted below
import * as message from './dependabot-triage-message.mjs';

type UpdateType = 'patch' | 'minor' | 'major' | 'unknown';
type RestComment = { id: number; body?: string | null; user?: { login?: string } | null };
const { TRIAGE_MARKER, TRIAGE_AUTHOR, findTriageComment, buildHoldComment, buildHoldEmail, extractRiskSummary, plainLanguageFor } = message as {
  extractRiskSummary: (r: unknown) => string | null;
  TRIAGE_MARKER: string;
  TRIAGE_AUTHOR: string;
  findTriageComment: (c: RestComment[]) => RestComment | undefined;
  plainLanguageFor: (t: UpdateType) => string;
  buildHoldComment: (i: {
    updateType: UpdateType;
    packageContext: string;
    riskSummary: string | null;
    riskFailureReason?: string;
  }) => string;
  buildHoldEmail: (i: {
    prNumber: string;
    title: string;
    updateType: UpdateType;
    packageContext: string;
    riskSummary: string | null;
    prUrl: string;
  }) => { subject: string; text: string };
};

const TYPES: UpdateType[] = ['patch', 'minor', 'major', 'unknown'];

describe('findTriageComment (REST API shape, numeric id)', () => {
  const bot = { login: TRIAGE_AUTHOR };
  it('returns the Actions-bot comment that carries the marker', () => {
    const found = findTriageComment([
      { id: 1, body: 'Labels missing', user: { login: 'dependabot[bot]' } },
      { id: 2, body: `⚠️ ${TRIAGE_MARKER} held`, user: bot },
    ]);
    expect(found?.id).toBe(2);
  });
  it('ignores a marker comment written by anyone else (public repo)', () => {
    expect(findTriageComment([{ id: 3, body: `${TRIAGE_MARKER} spoof`, user: { login: 'someone' } }])).toBeUndefined();
  });
  it('ignores bot comments without the marker and malformed entries', () => {
    expect(
      findTriageComment([
        { id: 4, body: 'other bot note', user: bot },
        { id: 5, body: null, user: bot },
        { id: 6, body: TRIAGE_MARKER, user: null },
      ])
    ).toBeUndefined();
  });
  it('returns undefined for an empty list', () => {
    expect(findTriageComment([])).toBeUndefined();
  });
});

describe('extractRiskSummary (Messages API response)', () => {
  const preamble = { type: 'text', text: "I'll search for the release notes." };
  const search = [
    { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'q' } },
    { type: 'web_search_tool_result', tool_use_id: 's1', content: [] },
  ];
  const cited = (text: string, url: string) => ({ type: 'text', text, citations: [{ type: 'web_search_result_location', url }] });

  it('drops the preamble, joins the cited blocks and lists each source once', () => {
    const content = [
      preamble,
      ...search,
      { type: 'text', text: '**Technical:** ' },
      cited('Fixes a high advisory', 'https://example.com/a'),
      { type: 'text', text: '. **Plain-English:** ' },
      cited('merge soon.', 'https://example.com/a'),
    ];
    expect(extractRiskSummary({ stop_reason: 'end_turn', content })).toBe(
      '**Technical:** Fixes a high advisory. **Plain-English:** merge soon.\n\nSources: https://example.com/a'
    );
  });

  it('skips text written between two searches', () => {
    const content = [preamble, ...search, { type: 'text', text: 'Let me check one more.' }, ...search, { type: 'text', text: 'Answer.' }];
    expect(extractRiskSummary({ stop_reason: 'end_turn', content })).toBe('Answer.');
  });

  it('uses the whole text when no search ran', () => {
    expect(extractRiskSummary({ stop_reason: 'end_turn', content: [{ type: 'text', text: ' Low risk. ' }] })).toBe('Low risk.');
  });

  it.each(['max_tokens', 'pause_turn', 'refusal'])('rejects an unfinished response (%s)', (stop_reason) => {
    expect(extractRiskSummary({ stop_reason, content: [{ type: 'text', text: 'Half a sen' }] })).toBeNull();
  });

  it('returns null when nothing follows the search', () => {
    expect(extractRiskSummary({ stop_reason: 'end_turn', content: [preamble, ...search] })).toBeNull();
  });

  it('defuses @names so a package scope never notifies an account', () => {
    expect(extractRiskSummary({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Bumps @types/node.' }] })).toBe('Bumps @\u200btypes/node.');
  });
});

describe('buildHoldComment (D-13: hold every PR)', () => {
  it.each(TYPES)('holds a %s update and never claims approval', (updateType) => {
    const body = buildHoldComment({ updateType, packageContext: '- foo: 1.0.0 → 1.0.1', riskSummary: 'ok' });
    expect(body).toContain(TRIAGE_MARKER);
    expect(body).toContain('held for operator review');
    expect(body).toContain(`**${updateType}**`);
    expect(body.toLowerCase()).not.toContain('auto-approved');
    expect(body.toLowerCase()).not.toContain('safe to merge');
  });

  it('includes technical context and plain language', () => {
    const body = buildHoldComment({ updateType: 'major', packageContext: '- next: 16.0.0 → 17.0.0', riskSummary: null, riskFailureReason: 'x' });
    expect(body).toContain('**Technical:**');
    expect(body).toContain('- next: 16.0.0 → 17.0.0');
    expect(body).toContain(`**In plain language:** ${plainLanguageFor('major')}`);
  });

  it('includes the AI summary when available', () => {
    const body = buildHoldComment({ updateType: 'patch', packageContext: 'p', riskSummary: 'Low risk.' });
    expect(body).toContain('**Risk research (AI):** Low risk.');
  });

  it('states why AI research is unavailable', () => {
    const body = buildHoldComment({ updateType: 'patch', packageContext: 'p', riskSummary: null, riskFailureReason: 'no key' });
    expect(body).toContain('unavailable — no key.');
  });
});

describe('plainLanguageFor', () => {
  it.each(TYPES)('has a sentence for %s', (t) => {
    expect(plainLanguageFor(t).length).toBeGreaterThan(20);
  });
  it('falls back to unknown for unexpected input', () => {
    expect(plainLanguageFor('weird' as UpdateType)).toBe(plainLanguageFor('unknown'));
  });
});

describe('buildHoldEmail', () => {
  it('names the PR, type and link', () => {
    const { subject, text } = buildHoldEmail({
      prNumber: '42',
      title: 'Bump foo from 1.0.0 to 2.0.0',
      updateType: 'major',
      packageContext: '- foo: 1.0.0 → 2.0.0',
      riskSummary: null,
      prUrl: 'https://github.com/o/r/pull/42',
    });
    expect(subject).toBe('[WCP] Dependabot PR #42 held for review (major)');
    expect(text).toContain('Nothing was approved or merged.');
    expect(text).toContain('https://github.com/o/r/pull/42');
    expect(text).toContain('Risk research (AI): unavailable');
  });
});
