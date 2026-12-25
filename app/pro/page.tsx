import type { Metadata } from 'next';

import { PaidBlock } from '@/components/conversion/PaidBlock';
import { PageSection, PageShell, SectionIntro, SurfaceCard } from '@/components/layout/page-shell';
import { ProComingSoonCta } from '@/components/pro/pro-cta';
import { getProProductDefinition } from '@/domain/pro-product';
import { getProOfferCards, type ProOfferCard } from '@/lib/pro-offers';
import { createProMetadata } from '@/lib/seo';

export const metadata: Metadata = createProMetadata();

// ---------------------------------------------------------------------------
// Offer card (pricing section)
// ---------------------------------------------------------------------------

type OfferMetric = Readonly<{ label: string; value: string }>;

const offerCardClassNames: Record<ProOfferCard['pricing']['tier'], string> = {
  entryOffer: 'border border-white/10 bg-surface text-paper shadow-[0_18px_35px_rgba(0,0,0,0.3)]',
  bestValueOffer: 'border border-accent/40 bg-accent text-ink shadow-[0_24px_50px_rgba(247,147,26,0.25)]'
};

const offerSurfaceClassNames: Record<ProOfferCard['pricing']['tier'], string> = {
  entryOffer: 'border border-white/10 bg-canvas/50 text-paper',
  bestValueOffer: 'border border-ink/15 bg-ink/20 text-ink'
};

const offerMutedTextClassNames: Record<ProOfferCard['pricing']['tier'], string> = {
  entryOffer: 'text-muted',
  bestValueOffer: 'text-ink/70'
};

const offerListClassNames: Record<ProOfferCard['pricing']['tier'], string> = {
  entryOffer: 'text-paper marker:text-muted',
  bestValueOffer: 'text-ink/80 marker:text-ink/50'
};

const OFFER_METRICS: Readonly<Record<ProOfferCard['id'], ReadonlyArray<OfferMetric>>> = {
  singleIssue: [
    { label: 'Coverage', value: '1 weekly Pro issue' },
    { label: 'Covers', value: 'This week only' }
  ],
  monthlyBundle: [
    { label: 'Coverage', value: '4 weekly Pro issues + month-end synthesis' },
    { label: 'Covers', value: 'All four weekly issues in the month' }
  ]
};

function OfferCard({ offer }: Readonly<{ offer: ProOfferCard }>): JSX.Element {
  const { pricing, product } = offer;
  const metrics = OFFER_METRICS[offer.id];
  const isBestValue = pricing.tier === 'bestValueOffer';

  return (
    <article className={`flex h-full flex-col rounded-[2rem] border p-5 sm:p-8 ${offerCardClassNames[pricing.tier]}`}>
      <div className="space-y-7 sm:space-y-10">
        <header className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p
              className={`inline-flex rounded-full border px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.18em] ${
                isBestValue ? 'border-white/10 bg-white/10 text-paper' : 'border-white/10 bg-canvas/50 text-paper'
              }`}
            >
              {pricing.valueLabel}
            </p>
            <p className={`text-sm font-medium ${offerMutedTextClassNames[pricing.tier]}`}>{pricing.comparisonHint}</p>
          </div>

          <div className="space-y-3">
            <h3 className="text-[1.7rem] font-semibold tracking-tight sm:text-[1.95rem]">{product.name}</h3>
            <p className={`text-base leading-8 ${offerMutedTextClassNames[pricing.tier]}`}>{product.shortDescription}</p>
          </div>
        </header>

        <div className={`rounded-[1.5rem] border px-5 py-7 sm:px-7 ${offerSurfaceClassNames[pricing.tier]}`}>
          <dl className="grid gap-3 lg:grid-cols-2">
            {metrics.map((metric) => (
              <div
                className={`rounded-2xl border px-4 py-4 ${isBestValue ? 'border-white/10 bg-black/10' : 'border-white/10 bg-surface'}`}
                key={metric.label}
              >
                <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-current/65">{metric.label}</dt>
                <dd className="mt-2 text-base font-medium leading-7 text-current">{metric.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="space-y-5">
          <div>
            <h4 className="text-base font-semibold text-current">Included</h4>
            {offer.id === 'monthlyBundle' ? (
              <>
                <p className={`mt-3 text-sm leading-7 ${offerMutedTextClassNames[pricing.tier]}`}>
                  Everything in Weekly Pro Single Issue, plus:
                </p>
                <ul className={`mt-2 list-disc space-y-3 pl-5 text-base leading-8 ${offerListClassNames[pricing.tier]}`}>
                  {product.includes.slice(1).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            ) : (
              <ul className={`mt-4 list-disc space-y-3 pl-5 text-base leading-8 ${offerListClassNames[pricing.tier]}`}>
                {product.includes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h4 className="text-base font-semibold text-current">Best for</h4>
            <p className={`mt-2 text-base leading-8 ${offerMutedTextClassNames[pricing.tier]}`}>{product.audience}</p>
          </div>
        </div>
      </div>

      <div className="mt-10 border-t border-current/10 pt-7">
        <ProComingSoonCta fullWidth showNote={false} tone={isBestValue ? 'light' : 'dark'} />
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ProPage(): JSX.Element {
  const offers = getProOfferCards();
  const singleIssueProduct = getProProductDefinition('singleIssue');

  return (
    <PageShell className="space-y-16 sm:space-y-20 lg:space-y-24">

      {/* 1 — Hero */}
      <section className="rounded-[2rem] bg-brand px-6 py-12 sm:px-10 sm:py-16 lg:px-14 lg:py-20">
        <div className="max-w-3xl space-y-6">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-white/60">The Pro Pack</p>
          <h1 className="text-[2rem] font-semibold tracking-tight text-white sm:text-[2.8rem] sm:leading-[1.1]">
            The decision layer on top of the free weekly.
          </h1>
          <p className="text-base leading-8 text-white/70">
            Every Monday, Crypto Pulse publishes a free orientation report. The Pro Pack adds the signals the free version
            doesn&apos;t publish — decision memo, thesis checklist, risk review, and watchlist levels.
          </p>
          <div className="pt-2">
            <ProComingSoonCta />
          </div>
        </div>
      </section>

      {/* 2 — What Pro delivers */}
      <PageSection aria-labelledby="what-pro-delivers-heading">
        <SectionIntro
          description="Five deliverables with every Pro issue — none of them on the free site."
          id="what-pro-delivers-heading"
          title="What the Pro Pack includes"
        />
        <ul className="mt-8 grid gap-5 sm:grid-cols-2">
          {singleIssueProduct.includes.map((item, i) => (
            <li
              className="flex gap-4 rounded-2xl border border-white/10 bg-surface px-5 py-5"
              key={item}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/20 text-xs font-bold text-accent">
                {i + 1}
              </span>
              <p className="text-base leading-7 text-muted">{item}</p>
            </li>
          ))}
        </ul>
      </PageSection>

      {/* 3 — Coverage options */}
      <PageSection aria-labelledby="pricing-heading" id="pricing">
        <SectionIntro
          description="Two options — one issue if this specific week needs more depth, four issues if you want to follow the market through the month."
          id="pricing-heading"
          title="Choose your coverage"
        />

        <div className="mt-8 grid gap-7 lg:grid-cols-2 lg:items-stretch">
          {offers.map((offer) => (
            <OfferCard key={offer.id} offer={offer} />
          ))}
        </div>
      </PageSection>

      {/* 4 — The Crypto Pulse approach */}
      <PageSection aria-labelledby="approach-heading">
        <SectionIntro
          description={undefined}
          id="approach-heading"
          title="The Crypto Pulse approach"
        />
        <div className="mx-auto mt-6 max-w-3xl space-y-6 text-base leading-8 text-muted">
          <p>
            Crypto Pulse publishes every Monday, regardless of whether the market did anything interesting. If it was a
            quiet week, the free report says so directly. If there was a real move, the free report explains it without
            calling it a trading signal. That&apos;s the register: honest orientation for readers who know how to use market
            information.
          </p>
          <p>
            Pro adds the signals layer. The decision memo, thesis, and risk checklist are the analyst&apos;s working notes —
            the structured reasoning behind the weekly orientation. They&apos;re useful if you&apos;re actually making decisions
            based on what the report says. If you&apos;re reading to stay oriented, the free version has what you need.
          </p>
        </div>
      </PageSection>

      {/* 5 — Final CTA (checkout paused, D-19) */}
      <PageSection>
        <SurfaceCard className="border-accent/20 bg-gradient-to-br from-surface to-canvas/50 p-6 sm:p-10">
          <PaidBlock variant="standalone" />
        </SurfaceCard>
      </PageSection>

    </PageShell>
  );
}
