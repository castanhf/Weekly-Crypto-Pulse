import type { Metadata } from 'next';
import Link from 'next/link';

import { NewsletterSignup } from '@/components/email/newsletter-signup';
import { getCtaClassName } from '@/components/layout/ui-primitives';
import { SIGNUP_LINK_HOURS, readSignupToken } from '@/lib/signup/signup-token';

export const metadata: Metadata = {
  title: 'Confirm your email',
  robots: { index: false, follow: false }
};

type Props = Readonly<{
  params: Promise<Readonly<{ token?: string[] }>>;
  searchParams: Promise<Readonly<{ failed?: string }>>;
}>;

/** Asks for one more tap instead of confirming on load: mail scanners open links by themselves. */
export default async function ConfirmSignupPage({ params, searchParams }: Props): Promise<JSX.Element> {
  const [token] = (await params).token ?? [];
  const { failed } = await searchParams;
  const signup = readSignupToken(token);

  if (!signup) {
    return (
      <div className="space-y-6">
        <NewsletterSignup
          description={`It may be incomplete or older than ${SIGNUP_LINK_HOURS} hours. Enter your email and we will send you a new one for the free reports.`}
          headingLevel="h1"
          submitLabel="Send a new link"
          title="This link does not work."
        />
        <p className="text-base text-muted">
          Joining the Pro waitlist?{' '}
          <Link className="text-paper underline underline-offset-2" href="/pro">
            Ask for a new link here
          </Link>
          .
        </p>
      </div>
    );
  }

  const isWaitlist = signup.list === 'waitlist';

  return (
    <div className="max-w-md space-y-5">
      <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">Ready to confirm?</h1>
      <p className="text-base leading-7 text-muted">
        {isWaitlist ? 'We will tell you when Pro opens at' : `We will send the free ${signup.daily ? 'weekly and daily reports' : 'weekly report'} to`}{' '}
        <strong className="font-semibold break-words text-paper">{signup.email}</strong>.
      </p>
      {failed ? (
        <p className="text-sm text-red-400" role="alert">
          Something went wrong on our side. Please try again.
        </p>
      ) : null}
      <form action="/api/subscribe/confirm" method="post">
        <input name="token" type="hidden" value={token} />
        <button className={getCtaClassName({ className: 'min-h-12 w-full cursor-pointer text-base font-semibold' })} type="submit">
          {isWaitlist ? 'Yes, join the waitlist' : 'Yes, sign me up'}
        </button>
      </form>
      <p className="text-sm text-muted">{isWaitlist ? 'No payment.' : 'Free.'} Unsubscribe any time.</p>
    </div>
  );
}
