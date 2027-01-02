import type { Metadata } from 'next';

import { NewsletterSignup } from '@/components/email/newsletter-signup';
import { SurfaceCard } from '@/components/layout/page-shell';

export const metadata: Metadata = {
  title: 'You are on the list',
  robots: { index: false, follow: false }
};

export default function WaitlistConfirmedPage(): JSX.Element {
  return (
    <div className="max-w-md space-y-6">
      <div className="space-y-3">
        <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">You are on the list.</h1>
        <p className="text-base leading-7 text-muted">We will email you when Pro opens, before anyone else.</p>
      </div>
      <SurfaceCard className="space-y-2">
        <p className="text-sm text-muted">Meanwhile, this one is free</p>
        <NewsletterSignup description="Every Monday. One short email, one link to the full report." />
      </SurfaceCard>
    </div>
  );
}
