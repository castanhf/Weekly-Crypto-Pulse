import type { Metadata } from 'next';

import { SignupForm } from '@/components/email/signup-form';
import { SurfaceCard } from '@/components/layout/page-shell';
import { ComingSoonBadge } from '@/components/pro/coming-soon-badge';
import { createProMetadata } from '@/lib/seo';

export const metadata: Metadata = createProMetadata();

const PRO_ADDS = [
  { name: 'The thesis', detail: 'Where the market stands, and what would prove it wrong.' },
  { name: 'The risks', detail: 'What could go wrong this week, in order.' },
  { name: 'What changed', detail: 'What is different from last week, and what is not.' },
  { name: 'Levels to watch', detail: 'The prices that matter, and why.' }
] as const;

/** Waitlist only: checkout is paused, so no price and no payment link (D-19, D-22). */
export default function ProPage(): JSX.Element {
  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="max-w-md space-y-6">
        <div className="space-y-4">
          <ComingSoonBadge />
          <SignupForm
            description="The free reports tell you what moved and why. Pro goes deeper: the thesis, the risks and the levels to watch."
            headingLevel="h1"
            list="waitlist"
            submitLabel="Join the waitlist"
            title="Go deeper than the free reports."
          />
        </div>
        <SurfaceCard className="space-y-1.5">
          <h2 className="text-base font-semibold">Founding members</h2>
          <p className="text-sm leading-6 text-muted">
            The first 100 people to buy Pro get a founding discount. The waitlist hears first, but joining it does not reserve a place.
          </p>
        </SurfaceCard>
      </div>

      <section aria-labelledby="pro-adds-heading" className="max-w-md space-y-4">
        <h2 className="text-xl font-semibold tracking-tight" id="pro-adds-heading">
          What Pro adds
        </h2>
        <dl>
          {PRO_ADDS.map(({ name, detail }) => (
            <div className="border-t border-white/10 py-3.5" key={name}>
              <dt className="text-base font-semibold">{name}</dt>
              <dd className="mt-0.5 text-base leading-7 text-muted">{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted">The daily and weekly reports are free.</p>
      </section>
    </div>
  );
}
