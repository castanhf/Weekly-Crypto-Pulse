import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';

import { NewsletterSignup } from '@/components/email/newsletter-signup';
import { ContentWidth, SurfaceCard } from '@/components/layout/page-shell';
import { getCtaClassName } from '@/components/layout/ui-primitives';
import { ArticleCard } from '@/components/reports/article-card';
import { loadLatestArtifacts } from '@/lib/reports/artifact-repository';
import { createReportsMetadata } from '@/lib/seo';

export const metadata: Metadata = createReportsMetadata();

const RECENT_REPORTS = 20;
const SIGNUP_AFTER = 3;

/** The landing page: `/` redirects here (D-27). */
export default function ReportsPage(): JSX.Element {
  return (
    <ContentWidth className="mx-auto space-y-5 sm:space-y-8" size="copy">
      <header className="space-y-2">
        <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight sm:text-[2.5rem]">What moved crypto, and why.</h1>
        <p className="text-[0.95rem] leading-normal text-muted sm:text-lg">
          A short daily and a weekly report every Monday. Free to read.
        </p>
      </header>

      <ul className="space-y-3.5 sm:space-y-5">
        {loadLatestArtifacts(RECENT_REPORTS).map((artifact, index) => (
          <Fragment key={artifact.slug}>
            <li>
              <ArticleCard artifact={artifact} />
            </li>
            {index + 1 === SIGNUP_AFTER && (
              <li>
                <SurfaceCard className="border-accent/35 sm:p-6 lg:p-6">
                  <NewsletterSignup />
                </SurfaceCard>
              </li>
            )}
          </Fragment>
        ))}
      </ul>

      <Link className={getCtaClassName({ className: 'w-full', tone: 'secondary' })} href="/reports/archive">
        See all reports
      </Link>
    </ContentWidth>
  );
}
