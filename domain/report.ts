import type { SchemaVersion } from './schema-version';
import type { CapitalFlows } from './market-data';

export type { SchemaVersion };

export type Regime = 'risk-on' | 'risk-off' | 'range-bound' | 'transition';

export type ReportMetadata = Readonly<{
  title: string;
  slug: string;
  publishedAt: string;
  weekLabel: string;
  summary: string;
  tags: ReadonlyArray<string>;
}>;

export type MarketSnapshot = Readonly<{
  totalMarketCapUsd: number;
  btcDominancePct: number;
  ethDominancePct: number;
  fearGreedIndex: number;
}>;

export type Mover = Readonly<{
  symbol: string;
  name: string;
  changePct7d: number;
  catalyst: string;
}>;

export type ReportSection = Readonly<{
  id: string;
  heading: string;
  body: string;
  highlights: ReadonlyArray<string>;
}>;

export type WatchlistLevel = Readonly<{
  asset: string;
  level: string;
  context: string;
}>;

export type ReportSignals = Readonly<{
  thesis: ReadonlyArray<string>;
  riskChecklist: ReadonlyArray<string>;
  watchlistLevels: ReadonlyArray<WatchlistLevel>;
  changedSinceLastWeek: ReadonlyArray<string>;
}>;

export type PlainspokenOpening = Readonly<{
  headline: string;
  body: string;
}>;

/** Short copy for the weekly email. Limits: lib/reports/email-teaser.ts. */
export type EmailTeaser = Readonly<{
  subject: string;
  hook: string;
  alsoInside: ReadonlyArray<Readonly<{ lead: string; detail: string }>>;
}>;

export type { CapitalFlows } from './market-data';

export type Report = Readonly<{
  metadata: ReportMetadata;
  regime: Regime;
  marketSnapshot: MarketSnapshot;
  movers: ReadonlyArray<Mover>;
  sections: ReadonlyArray<ReportSection>;
  signals: ReportSignals;
  /** Weekly v1.1 additive field. Present on new weeklies; absent on v1.0 artifacts. */
  plainspokenOpening?: PlainspokenOpening;
  /** Weekly v1.2 additive field. DeFiLlama TVL data. Absent on v1.0/v1.1 artifacts. */
  capitalFlows?: CapitalFlows;
  /** Weekly v1.3 additive field. Adaptive labels based on market regime (all-positive/all-negative/mixed). */
  sectionLabels?: Readonly<{ winners: string; losers: string }>;
  /** Weekly v1.4 additive field. Absent on older artifacts, or when the model's copy broke the limits. */
  emailTeaser?: EmailTeaser;
}>;

export type ReportArtifact = Readonly<{
  schemaVersion: SchemaVersion;
  report: Report;
  generatedAt?: string;
}>;

export type ParsedReportArtifact = Readonly<{
  report: Report;
  artifact: Readonly<{
    schemaVersion: SchemaVersion | 'legacy';
    generatedAt?: string;
  }>;
}>;
