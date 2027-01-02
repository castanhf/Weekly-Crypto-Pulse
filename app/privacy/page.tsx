import type { Metadata } from 'next';

import { PageHeader, PageSection, PageShell, SurfaceCard } from '@/components/layout/page-shell';
import { createPrivacyMetadata } from '@/lib/seo';

export const metadata: Metadata = createPrivacyMetadata();

// OPERATOR NOTE: This page contains boilerplate placeholder text that must be
// reviewed and updated by a qualified legal professional before going live.
// Do not treat this content as legally sound or jurisdiction-compliant.

export default function PrivacyPage(): JSX.Element {
  return (
    <PageShell>
      <PageHeader
        className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-surface via-surface to-canvas/50 px-5 py-7 shadow-[0_20px_50px_rgba(0,0,0,0.4)] sm:px-8 sm:py-9"
        description="How Crypto Pulse collects, uses, and protects your information."
        eyebrow="Privacy policy"
        title="Your data, handled plainly."
      />

      <PageSection>
        <SurfaceCard className="space-y-4 border-l-4 border-accent/60 bg-accent/5">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-accent">Operator note</p>
          <p className="text-sm leading-7 text-muted">
            This privacy policy is boilerplate placeholder text. It has not been reviewed by a lawyer and does not
            constitute legal advice. A qualified legal professional must review and update this page before it is
            treated as binding or jurisdiction-compliant.
          </p>
        </SurfaceCard>
      </PageSection>

      <PageSection>
        <SurfaceCard className="space-y-5">
          <h2 className="text-[1.45rem] font-semibold tracking-tight">Who is responsible</h2>
          <p className="text-base leading-8 text-muted">
            Crypto Pulse is run by Filipe Castanheira, who is responsible for the personal data described on this page. Contact:{' '}
            <a className="underline underline-offset-2 hover:text-paper" href="mailto:hello@weekly-crypto-pulse.com">
              hello@weekly-crypto-pulse.com
            </a>
            .
          </p>
        </SurfaceCard>
      </PageSection>

      <PageSection>
        <SurfaceCard className="space-y-5">
          <h2 className="text-[1.45rem] font-semibold tracking-tight">What we collect</h2>
          <p className="text-base leading-8 text-muted">
            When you ask for our newsletter, we email you a link to confirm. You join the list only after you confirm.
            We then keep your email address, whether you chose the daily report, and where you found us (for example, the
            name of the site that linked to us). If you never confirm, you are not added to the list; our email provider
            still keeps a record of the confirmation email it sent.
          </p>
          <p className="text-base leading-8 text-muted">
            The Pro waitlist is a separate list and works the same way: we keep your email address and where you found
            us, and use them only to email you about Pro. Joining it does not sign you up for the newsletter.
          </p>
          <p className="text-base leading-8 text-muted">
            Paid reports are not on sale at the moment. For past purchases, payment details were handled by Stripe and are
            not stored on our servers.
          </p>
          <p className="text-base leading-8 text-muted">
            We use Vercel Analytics and Vercel Speed Insights to understand how the site is used and how it performs.
            These tools are cookieless — they do not set tracking cookies, do not build cross-site profiles, and do not
            collect personally identifiable information. Vercel Analytics records aggregate page view counts and referrer
            information; Speed Insights measures Core Web Vitals (page load performance). No individual user is tracked
            across sessions or sites.
          </p>
        </SurfaceCard>
      </PageSection>

      <PageSection>
        <SurfaceCard className="space-y-5">
          <h2 className="text-[1.45rem] font-semibold tracking-tight">How we use your information</h2>
          <ul className="space-y-3.5 text-base leading-8 text-muted">
            <li className="border-l-2 border-line pl-4">To deliver reports and newsletters you have subscribed to or purchased.</li>
            <li className="border-l-2 border-line pl-4">To process payments and send order confirmations.</li>
            <li className="border-l-2 border-line pl-4">To send occasional product updates or announcements directly related to Crypto Pulse (you can unsubscribe at any time).</li>
            <li className="border-l-2 border-line pl-4">To improve the site using aggregate, anonymised analytics.</li>
          </ul>
          <p className="text-base leading-8 text-muted">
            We do not sell or rent your personal information to third parties.
          </p>
        </SurfaceCard>
      </PageSection>

      <PageSection>
        <SurfaceCard className="space-y-5">
          <h2 className="text-[1.45rem] font-semibold tracking-tight">Third-party services</h2>
          <p className="text-base leading-8 text-muted">
            We use the following third-party services which may process your data under their own privacy policies:
          </p>
          <ul className="space-y-3.5 text-base leading-8 text-muted">
            <li className="border-l-2 border-line pl-4"><strong className="text-paper">Stripe</strong> — payment processing</li>
            <li className="border-l-2 border-line pl-4"><strong className="text-paper">Resend</strong> — newsletter list, Pro waitlist, confirmation emails and email delivery. Resend&apos;s privacy policy: <a className="underline underline-offset-2 hover:text-paper" href="https://resend.com/legal/privacy-policy" rel="noopener noreferrer" target="_blank">resend.com/legal/privacy-policy</a></li>
            <li className="border-l-2 border-line pl-4"><strong className="text-paper">Vercel</strong> — site hosting, edge network, and cookieless analytics (Vercel Analytics + Speed Insights). Vercel&apos;s privacy policy: <a className="underline underline-offset-2 hover:text-paper" href="https://vercel.com/legal/privacy-policy" rel="noopener noreferrer" target="_blank">vercel.com/legal/privacy-policy</a></li>
          </ul>
        </SurfaceCard>
      </PageSection>

      <PageSection>
        <SurfaceCard className="space-y-5">
          <h2 className="text-[1.45rem] font-semibold tracking-tight">Your rights</h2>
          <p className="text-base leading-8 text-muted">
            You may request access to, correction of, or deletion of any personal data we hold about you. Every
            newsletter and waitlist email has an unsubscribe link, which stops all emails from us. To make a request, email us at{' '}
            <a className="underline underline-offset-2 hover:text-paper" href="mailto:hello@weekly-crypto-pulse.com">
              hello@weekly-crypto-pulse.com
            </a>{' '}
            or use the <a className="underline underline-offset-2 hover:text-paper" href="/contact">contact page</a>.
            We aim to respond within 30 days.
          </p>
        </SurfaceCard>
      </PageSection>

      <PageSection>
        <SurfaceCard className="space-y-5">
          <h2 className="text-[1.45rem] font-semibold tracking-tight">Cookies</h2>
          <p className="text-base leading-8 text-muted">
            The analytics tools used on this site (Vercel Analytics and Vercel Speed Insights) are cookieless — they
            do not set or read cookies. No third-party advertising cookies are used. If other cookies or local storage
            are introduced in future (for example, for session management), this policy will be updated to reflect that.
          </p>
        </SurfaceCard>
      </PageSection>

      <PageSection>
        <SurfaceCard className="space-y-5">
          <h2 className="text-[1.45rem] font-semibold tracking-tight">Changes to this policy</h2>
          <p className="text-base leading-8 text-muted">
            We may update this policy from time to time. Material changes will be noted at the top of this page with
            a revision date. Continued use of the site after changes constitutes acceptance of the updated policy.
          </p>
        </SurfaceCard>
      </PageSection>
    </PageShell>
  );
}
