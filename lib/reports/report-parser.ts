import { WEEKLY_SCHEMA_V1_0, WEEKLY_SCHEMA_V1_1, WEEKLY_SCHEMA_V1_2, WEEKLY_SCHEMA_V1_3, WEEKLY_SCHEMA_V1_4, type SchemaVersion } from '../../domain/schema-version';
import type { CapitalFlows, ChainTvlEntry, NotableTvlMovement } from '../../domain/market-data';
import {
  type MarketSnapshot,
  type Mover,
  type ParsedReportArtifact,
  type PlainspokenOpening,
  type Regime,
  type Report,
  type ReportMetadata,
  type ReportSection,
  type ReportSignals,
  type WatchlistLevel
} from '../../domain/report';
import { parseEmailTeaser } from './email-teaser';
import { assertArray, assertNumber, assertRecord, assertString, assertStringArray } from './json-assertions';

const VALID_REGIMES: ReadonlySet<Regime> = new Set(['risk-on', 'risk-off', 'range-bound', 'transition']);

/** Schema versions the parser accepts from on-disk artifacts. */
const SUPPORTED_SCHEMA_VERSIONS: ReadonlySet<string> = new Set([
  '1.0',            // legacy format produced before the weekly@* prefix was introduced
  WEEKLY_SCHEMA_V1_0,
  WEEKLY_SCHEMA_V1_1,
  WEEKLY_SCHEMA_V1_2,
  WEEKLY_SCHEMA_V1_3,
  WEEKLY_SCHEMA_V1_4
]);

const parseMetadata = (value: unknown): ReportMetadata => {
  const metadata = assertRecord(value, 'metadata');

  return {
    title: assertString(metadata.title, 'metadata.title'),
    slug: assertString(metadata.slug, 'metadata.slug'),
    publishedAt: assertString(metadata.publishedAt, 'metadata.publishedAt'),
    weekLabel: assertString(metadata.weekLabel, 'metadata.weekLabel'),
    summary: assertString(metadata.summary, 'metadata.summary'),
    tags: assertStringArray(metadata.tags, 'metadata.tags')
  };
};

const parseRegime = (value: unknown): Regime => {
  const regime = assertString(value, 'regime');

  if (!VALID_REGIMES.has(regime as Regime)) {
    throw new Error(`Invalid report data at "regime": unsupported value "${regime}".`);
  }

  return regime as Regime;
};

const parseMarketSnapshot = (value: unknown): MarketSnapshot => {
  const marketSnapshot = assertRecord(value, 'marketSnapshot');

  return {
    totalMarketCapUsd: assertNumber(marketSnapshot.totalMarketCapUsd, 'marketSnapshot.totalMarketCapUsd'),
    btcDominancePct: assertNumber(marketSnapshot.btcDominancePct, 'marketSnapshot.btcDominancePct'),
    ethDominancePct: assertNumber(marketSnapshot.ethDominancePct, 'marketSnapshot.ethDominancePct'),
    fearGreedIndex: assertNumber(marketSnapshot.fearGreedIndex, 'marketSnapshot.fearGreedIndex')
  };
};

const parseCollection = <T>(
  value: unknown,
  fieldPath: string,
  parseItem: (item: unknown, index: number) => T
): ReadonlyArray<T> => assertArray(value, fieldPath).map(parseItem);

const parseMovers = (value: unknown): ReadonlyArray<Mover> =>
  parseCollection(value, 'movers', (entry, index) => {
    const moverFieldPath = `movers[${index}]`;
    const mover = assertRecord(entry, moverFieldPath);

    return {
      symbol: assertString(mover.symbol, `${moverFieldPath}.symbol`),
      name: assertString(mover.name, `${moverFieldPath}.name`),
      changePct7d: assertNumber(mover.changePct7d, `${moverFieldPath}.changePct7d`),
      catalyst: assertString(mover.catalyst, `${moverFieldPath}.catalyst`)
    };
  });

const parseSections = (value: unknown): ReadonlyArray<ReportSection> => {
  const sections = parseCollection(value, 'sections', (entry, index) => {
    const sectionFieldPath = `sections[${index}]`;
    const section = assertRecord(entry, sectionFieldPath);

    return {
      id: assertString(section.id, `${sectionFieldPath}.id`),
      heading: assertString(section.heading, `${sectionFieldPath}.heading`),
      body: assertString(section.body, `${sectionFieldPath}.body`),
      highlights: assertStringArray(section.highlights, `${sectionFieldPath}.highlights`)
    };
  });

  const sectionIds = new Set<string>();

  for (const section of sections) {
    if (sectionIds.has(section.id)) {
      throw new Error(`Invalid report data: duplicate section id "${section.id}".`);
    }

    sectionIds.add(section.id);
  }

  return sections;
};

const parseWatchlistLevels = (value: unknown): ReadonlyArray<WatchlistLevel> =>
  parseCollection(value, 'signals.watchlistLevels', (entry, index) => {
    const levelFieldPath = `signals.watchlistLevels[${index}]`;
    const level = assertRecord(entry, levelFieldPath);

    return {
      asset: assertString(level.asset, `${levelFieldPath}.asset`),
      level: assertString(level.level, `${levelFieldPath}.level`),
      context: assertString(level.context, `${levelFieldPath}.context`)
    };
  });

const parseSignals = (value: unknown): ReportSignals => {
  const signals = assertRecord(value, 'signals');
  const riskChecklist = assertStringArray(signals.riskChecklist, 'signals.riskChecklist');

  if (riskChecklist.length !== 5) {
    throw new Error('Invalid report data at "signals.riskChecklist": expected exactly 5 items.');
  }

  return {
    thesis: assertStringArray(signals.thesis, 'signals.thesis'),
    riskChecklist,
    watchlistLevels: parseWatchlistLevels(signals.watchlistLevels),
    changedSinceLastWeek: assertStringArray(signals.changedSinceLastWeek, 'signals.changedSinceLastWeek')
  };
};

const parsePlainspokenOpening = (value: unknown): PlainspokenOpening | undefined => {
  if (value === undefined || value === null) return undefined;

  const opening = assertRecord(value, 'plainspokenOpening');

  return {
    headline: assertString(opening.headline, 'plainspokenOpening.headline'),
    body: assertString(opening.body, 'plainspokenOpening.body')
  };
};

const parseChainTvlEntry = (entry: unknown, prefix: string): ChainTvlEntry => {
  const chain = assertRecord(entry, prefix);
  return {
    chain: assertString(chain.chain, `${prefix}.chain`),
    tvlUsd: assertNumber(chain.tvlUsd, `${prefix}.tvlUsd`),
    changePct24h: assertNumber(chain.changePct24h, `${prefix}.changePct24h`),
    changeUsd24h: assertNumber(chain.changeUsd24h, `${prefix}.changeUsd24h`)
  };
};

const parseCapitalFlows = (value: unknown): CapitalFlows | undefined => {
  if (value === undefined || value === null) return undefined;

  const flows = assertRecord(value, 'capitalFlows');
  const topChainsTvl = assertArray(flows.topChainsTvl, 'capitalFlows.topChainsTvl').map((e, i) =>
    parseChainTvlEntry(e, `capitalFlows.topChainsTvl[${i}]`)
  );
  const notableMovements: ReadonlyArray<NotableTvlMovement> = assertArray(flows.notableMovements, 'capitalFlows.notableMovements').map((e, i) => {
    const base = parseChainTvlEntry(e, `capitalFlows.notableMovements[${i}]`);
    const raw = assertRecord(e, `capitalFlows.notableMovements[${i}]`);
    const trigger = assertString(raw.trigger, `capitalFlows.notableMovements[${i}].trigger`);
    if (trigger !== 'percent_threshold' && trigger !== 'absolute_threshold') {
      throw new Error(`Invalid value at "capitalFlows.notableMovements[${i}].trigger": "${trigger}".`);
    }
    return { ...base, trigger: trigger as 'percent_threshold' | 'absolute_threshold' };
  });
  return { topChainsTvl, notableMovements };
};

const parseSectionLabels = (value: unknown): Readonly<{ winners: string; losers: string }> | undefined => {
  if (value === undefined || value === null) return undefined;
  const labels = assertRecord(value, 'sectionLabels');
  return {
    winners: assertString(labels.winners, 'sectionLabels.winners'),
    losers: assertString(labels.losers, 'sectionLabels.losers')
  };
};

const parseReportShape = (rawReport: unknown): Report => {
  const report = assertRecord(rawReport, 'report');

  return {
    metadata: parseMetadata(report.metadata),
    regime: parseRegime(report.regime),
    marketSnapshot: parseMarketSnapshot(report.marketSnapshot),
    movers: parseMovers(report.movers),
    sections: parseSections(report.sections),
    signals: parseSignals(report.signals),
    plainspokenOpening: parsePlainspokenOpening(report.plainspokenOpening),
    ...(report.capitalFlows !== undefined ? { capitalFlows: parseCapitalFlows(report.capitalFlows) } : {}),
    ...(report.sectionLabels !== undefined ? { sectionLabels: parseSectionLabels(report.sectionLabels) } : {}),
    ...(report.emailTeaser !== undefined ? { emailTeaser: parseEmailTeaser(report.emailTeaser) } : {})
  };
};

/** Normalises the on-disk schemaVersion to the canonical SchemaVersion type.
 *  The legacy "1.0" string (used before the weekly@* prefix was introduced)
 *  is mapped to WEEKLY_SCHEMA_V1_0. */
const parseSchemaVersion = (value: unknown): SchemaVersion => {
  const schemaVersion = assertString(value, 'schemaVersion');

  if (schemaVersion === '1.0') return WEEKLY_SCHEMA_V1_0;

  if (!SUPPORTED_SCHEMA_VERSIONS.has(schemaVersion)) {
    throw new Error(`Invalid report data at "schemaVersion": unsupported version "${schemaVersion}".`);
  }

  return schemaVersion as SchemaVersion;
};

const parseGeneratedAt = (value: unknown): string => {
  const generatedAt = assertString(value, 'generatedAt');

  if (Number.isNaN(Date.parse(generatedAt))) {
    throw new Error(`Invalid report data at "generatedAt": expected ISO timestamp, received "${generatedAt}".`);
  }

  return generatedAt;
};

const isVersionedArtifact = (value: Record<string, unknown>): value is Record<'schemaVersion' | 'report', unknown> =>
  'schemaVersion' in value;

export const parseReportArtifactJson = (rawJson: string, source: string): ParsedReportArtifact => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawJson) as unknown;
  } catch {
    throw new Error(`Invalid JSON in report file "${source}".`);
  }

  const root = assertRecord(parsed, 'root');

  if (!isVersionedArtifact(root)) {
    return {
      report: parseReportShape(root),
      artifact: {
        schemaVersion: 'legacy'
      }
    };
  }

  const schemaVersion = parseSchemaVersion(root.schemaVersion);
  const generatedAt = 'generatedAt' in root && root.generatedAt !== undefined ? parseGeneratedAt(root.generatedAt) : undefined;

  return {
    report: parseReportShape(root.report),
    artifact: {
      schemaVersion,
      generatedAt
    }
  };
};

export const parseReportJson = (rawJson: string, source: string): Report => parseReportArtifactJson(rawJson, source).report;
