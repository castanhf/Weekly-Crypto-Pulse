import Link from 'next/link';

import { SurfaceCard } from '@/components/layout/page-shell';
import { getCtaClassName } from '@/components/layout/ui-primitives';
import { ComingSoonBadge } from '@/components/pro/coming-soon-badge';

/** Closes every report page and leads to the waitlist. Checkout is paused (D-19, D-22). */
export function PaidBlock(): JSX.Element {
  return (
    <SurfaceCard className="space-y-5">
      <ComingSoonBadge>Pro · Coming soon</ComingSoonBadge>
      <div className="space-y-2">
        <h2 className="text-[1.35rem] font-semibold leading-snug tracking-tight sm:text-[1.6rem]">Want to go deeper than the headlines?</h2>
        <p className="text-base leading-7 text-muted">Pro adds the thesis, the risks and the levels to watch.</p>
      </div>
      <Link className={getCtaClassName({ className: 'min-h-12 w-full text-base font-semibold sm:w-auto sm:px-8' })} href="/pro">
        Join the waitlist
      </Link>
    </SurfaceCard>
  );
}
