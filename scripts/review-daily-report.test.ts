// @vitest-environment node
import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('../lib/llm/client', () => ({ callLlm: vi.fn() }));
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    access: vi.fn(),
    mkdir: vi.fn().mockResolvedValue(undefined),
    readFile: vi.fn(),
    writeFile: vi.fn().mockResolvedValue(undefined)
  };
});

import { callLlm } from '../lib/llm/client';
import * as fs from 'node:fs/promises';
import { reviewDailyReport } from './review-daily-report';

const TARGET_DATE = '2026-05-07';

const MOCK_DRAFT = JSON.stringify({
  schemaVersion: 'daily@1.0',
  generatedAt: '2026-05-07T06:30:00.000Z',
  publishedAt: TARGET_DATE,
  slug: `${TARGET_DATE}-bitcoin-holds-above-95000`,
  headline: 'Bitcoin holds above $95,000 as markets drift sideways.',
  summary: 'Bitcoin traded in a tight range above $95,000 on Wednesday.',
  whatMoved: { winners: [], losers: [], topTracked: [] },
  whyItMoved: 'Markets drifted on light volume with no major catalysts.',
  worthKnowing: ['For deeper context, see this week\'s Crypto Pulse: https://crypto-pulse.com/reports/2026-04-28-bull-market-thesis'],
  snapshot: { totalMarketCapUsd: 3_200_000_000_000, btcDominancePct: 58.7, ethDominancePct: 13.1, fearGreedIndex: 72 },
  tags: ['crypto', 'daily']
});

const MOCK_RESEARCHER = JSON.stringify({
  targetDate: TARGET_DATE,
  marketSnapshot: { totalMarketCapUsd: 3_200_000_000_000, btcDominancePct: 58.7, ethDominancePct: 13.1, fearGreedIndex: 72 },
  topTracked: [],
  movers: { winners: [], losers: [] },
  newsItems: []
});

const APPROVED_RESPONSE = {
  content: JSON.stringify({
    verdict: 'APPROVED',
    failedItems: [],
    passingItems: ['1 — Register Check', '2 — Advisory Framing Check', '3 — Winners-and-Losers Check',
      '4 — Stablecoin/Derivative Narration Check', '5 — Length Check', '6 — Section Completeness',
      '7 — Schema Check', '8 — Factual Traceability Check', '9 — Footer Check']
  }),
  provider: 'anthropic' as const,
  model: 'claude-sonnet-4-6' as const,
  usage: { inputTokens: 1000, outputTokens: 200 },
  rawResponse: {}
};

const REVISION_RESPONSE = {
  content: JSON.stringify({
    verdict: 'REVISION_REQUESTED',
    failedItems: [{ checkItem: '2 — Advisory Framing Check', verdict: 'FAIL' as const, detail: 'Found advisory phrasing', quotedText: 'you should' }],
    passingItems: ['1 — Register Check']
  }),
  provider: 'anthropic' as const,
  model: 'claude-sonnet-4-6' as const,
  usage: { inputTokens: 1000, outputTokens: 200 },
  rawResponse: {}
};

describe('reviewDailyReport', () => {
  beforeEach(() => {
    vi.mocked(callLlm).mockReset();
    vi.mocked(fs.access).mockReset().mockRejectedValue({ code: 'ENOENT' }); // No sentinel, no errors file
    vi.mocked(fs.mkdir).mockReset().mockResolvedValue(undefined);
    vi.mocked(fs.writeFile).mockReset().mockResolvedValue(undefined);
    vi.mocked(fs.readFile).mockReset().mockImplementation(async (filePath) => {
      const p = filePath as string;
      if (p.includes(`draft-${TARGET_DATE}.json`)) {
        return MOCK_DRAFT as ReturnType<typeof fs.readFile> extends Promise<infer T> ? T : never;
      }
      if (p.includes('local-daily-input')) {
        return MOCK_RESEARCHER as ReturnType<typeof fs.readFile> extends Promise<infer T> ? T : never;
      }
      throw { code: 'ENOENT' };
    });
  });

  it('writes approval marker when LLM approves', async () => {
    vi.mocked(callLlm).mockResolvedValue(APPROVED_RESPONSE);

    const result = await reviewDailyReport(TARGET_DATE, 1);

    expect(result.verdict).toBe('approved');
    expect(result.headline).toBe('Bitcoin holds above $95,000 as markets drift sideways.');
    expect(result.failedCheckIds).toHaveLength(0);

    const writeCalls = vi.mocked(fs.writeFile).mock.calls;
    const approvalCall = writeCalls.find(([p]) => typeof p === 'string' && p.includes(`.approved-${TARGET_DATE}`));
    expect(approvalCall).toBeDefined();
    const approvalContent = JSON.parse(approvalCall![1] as string) as { allChecksPassed: boolean };
    expect(approvalContent.allChecksPassed).toBe(true);
  });

  it('writes revision request when LLM rejects', async () => {
    vi.mocked(callLlm).mockResolvedValue(REVISION_RESPONSE);

    const result = await reviewDailyReport(TARGET_DATE, 1);

    expect(result.verdict).toBe('revision-requested');
    expect(result.headline).toBe('Bitcoin holds above $95,000 as markets drift sideways.');
    expect(result.failedCheckIds).toEqual(['2 — Advisory Framing Check']);

    const writeCalls = vi.mocked(fs.writeFile).mock.calls;
    const revisionsCall = writeCalls.find(([p]) => typeof p === 'string' && p.includes(`.revisions-${TARGET_DATE}`));
    expect(revisionsCall).toBeDefined();
    const revisionsContent = JSON.parse(revisionsCall![1] as string) as { revisionRound: number; failedItems: unknown[] };
    expect(revisionsContent.revisionRound).toBe(1);
    expect(revisionsContent.failedItems).toHaveLength(1);
  });

  it('auto-approves on round 5 without LLM call', async () => {
    const result = await reviewDailyReport(TARGET_DATE, 5);

    expect(result.verdict).toBe('approved');
    expect(result.failedCheckIds).toHaveLength(0);
    expect(vi.mocked(callLlm)).not.toHaveBeenCalled();

    const writeCalls = vi.mocked(fs.writeFile).mock.calls;
    const approvalCall = writeCalls.find(([p]) => typeof p === 'string' && p.includes(`.approved-${TARGET_DATE}`));
    expect(approvalCall).toBeDefined();
    const approvalContent = JSON.parse(approvalCall![1] as string) as { autoApproved: boolean; allChecksPassed: boolean };
    expect(approvalContent.autoApproved).toBe(true);
    expect(approvalContent.allChecksPassed).toBe(false);
  });

  it('passes revision round number to LLM prompt', async () => {
    vi.mocked(callLlm).mockResolvedValue(APPROVED_RESPONSE);

    await reviewDailyReport(TARGET_DATE, 2);

    expect(vi.mocked(callLlm)).toHaveBeenCalledTimes(1);
    const llmCall = vi.mocked(callLlm).mock.calls[0];
    const userMessage = llmCall[0].messages.find((m) => m.role === 'user');
    expect(userMessage?.content).toContain('round 2');
  });

  it('tells the editor to fail prose that calls the covered day "today" (D-18)', async () => {
    vi.mocked(callLlm).mockResolvedValue(APPROVED_RESPONSE);

    await reviewDailyReport(TARGET_DATE, 1);

    const userMessage = vi.mocked(callLlm).mock.calls[0][0].messages.find((m) => m.role === 'user');
    expect(userMessage?.content).toContain('TIME FRAME');
    expect(userMessage?.content).toContain('Checklist Item 8');
  });

  it('uses Sonnet 4.6 for the editor (D-16)', async () => {
    vi.mocked(callLlm).mockResolvedValue(APPROVED_RESPONSE);

    await reviewDailyReport(TARGET_DATE, 1);

    const llmCall = vi.mocked(callLlm).mock.calls[0];
    expect(llmCall[0].model).toBe('claude-sonnet-4-6');
  });

  it('ReviewOutcome includes passCount equal to passingItems length on approval', async () => {
    vi.mocked(callLlm).mockResolvedValue(APPROVED_RESPONSE);

    const result = await reviewDailyReport(TARGET_DATE, 1);

    const passingItemsCount = (JSON.parse(APPROVED_RESPONSE.content) as { passingItems: string[] }).passingItems.length;
    expect(result.passCount).toBe(passingItemsCount);
  });

  it('ReviewOutcome includes passCount equal to passingItems length on revision-requested', async () => {
    vi.mocked(callLlm).mockResolvedValue(REVISION_RESPONSE);

    const result = await reviewDailyReport(TARGET_DATE, 1);

    const passingItemsCount = (JSON.parse(REVISION_RESPONSE.content) as { passingItems: string[] }).passingItems.length;
    expect(result.passCount).toBe(passingItemsCount);
  });

  it('ReviewOutcome passCount is 0 on auto-approve (round 5)', async () => {
    const result = await reviewDailyReport(TARGET_DATE, 5);

    expect(result.verdict).toBe('approved');
    expect(result.passCount).toBe(0);
  });
});
describe('buildResearcherSummary', () => {
  it('passes topTracked prices and market caps to the editor (Checklist Item 8 sources)', async () => {
    const { buildResearcherSummary } = await import('./review-daily-report');
    const input = {
      ...JSON.parse(MOCK_RESEARCHER),
      topTracked: [{
        symbol: 'BTC', name: 'Bitcoin', marketCapRank: 1, priceUsd: 95_123.45, changePct24h: 1.2,
        marketCapUsd: 1_890_000_000_000, isStablecoin: false, isWrappedOrDerivative: false
      }]
    };
    const summary = JSON.parse(buildResearcherSummary(input));
    expect(summary.topTracked[0]).toEqual({
      symbol: 'BTC', priceUsd: 95_123.45, changePct24h: 1.2, marketCapUsd: 1_890_000_000_000,
      isStablecoin: false, isWrappedOrDerivative: false
    });
  });

  it('sends the topTracked prices in the editor prompt', async () => {
    vi.mocked(callLlm).mockReset();
    vi.mocked(fs.access).mockReset().mockRejectedValue({ code: 'ENOENT' });
    const researcher = JSON.stringify({
      ...JSON.parse(MOCK_RESEARCHER),
      topTracked: [{
        symbol: 'ETH', name: 'Ethereum', marketCapRank: 2, priceUsd: 3_456.78, changePct24h: -0.8,
        marketCapUsd: 417_000_000_000, isStablecoin: false, isWrappedOrDerivative: false
      }]
    });
    vi.mocked(fs.readFile).mockReset().mockImplementation((async (p: unknown) => {
      const filePath = String(p);
      if (filePath.includes(`draft-${TARGET_DATE}.json`)) return MOCK_DRAFT;
      if (filePath.includes('local-daily-input')) return researcher;
      throw { code: 'ENOENT' };
    }) as unknown as typeof fs.readFile);
    vi.mocked(callLlm).mockResolvedValue(APPROVED_RESPONSE);

    await reviewDailyReport(TARGET_DATE, 1);

    const prompt = vi.mocked(callLlm).mock.calls.at(-1)![0].messages.at(-1)!.content as string;
    expect(prompt).toContain('"priceUsd": 3456.78');
    expect(prompt).toContain('"marketCapUsd": 417000000000');
  });
});
