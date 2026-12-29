'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { getCtaClassName } from '@/components/layout/ui-primitives';
import { resolveSignupSource } from '@/lib/signup/signup-source';

type Status = 'idle' | 'loading' | 'sent' | 'already-sent' | 'invalid' | 'limited' | 'error';

type Props = Readonly<{
  title?: string;
  description?: string;
  submitLabel?: string;
  headingLevel?: 'h1' | 'h2';
}>;

const ERROR_MESSAGES: Partial<Record<Status, string>> = {
  invalid: 'That email does not look right. Check it and try again.',
  limited: 'Too many tries. Wait 10 minutes and try again.',
  error: 'We could not send the email. Please try again in a moment.'
};

// Read once, when the first page of the visit loads. Later pages open without a full load, so this
// still holds the original source and nothing has to be stored in the browser.
const landingSource =
  typeof window === 'undefined'
    ? undefined
    : resolveSignupSource({ search: window.location.search, referrer: document.referrer, hostname: window.location.hostname });

const toStatus = async (response: Response): Promise<Status> => {
  if (response.ok) {
    const { alreadySent } = (await response.json()) as { alreadySent?: boolean };
    return alreadySent ? 'already-sent' : 'sent';
  }
  if (response.status === 400) return 'invalid';
  return response.status === 429 ? 'limited' : 'error';
};

export function NewsletterSignup({
  title = 'Get the weekly report by email',
  description = 'Free, every Monday. One short email, one link to the full report.',
  submitLabel = 'Get the free report',
  headingLevel: Heading = 'h2'
}: Props): JSX.Element {
  const [email, setEmail] = useState('');
  const [daily, setDaily] = useState(false);
  const [topicRef, setTopicRef] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const sentHeadingRef = useRef<HTMLHeadingElement>(null);

  // The form the person was using is gone, so move focus (and screen readers) to what replaced it.
  const isSent = status === 'sent' || status === 'already-sent';
  useEffect(() => {
    if (isSent) {
      sentHeadingRef.current?.focus();
    }
  }, [isSent]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setStatus('loading');

    try {
      const response = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, daily, topicRef, source: landingSource })
      });
      setStatus(await toStatus(response));
    } catch {
      setStatus('error');
    }
  };

  if (isSent) {
    return (
      <div className="max-w-md space-y-3">
        <Heading className="text-xl font-semibold tracking-tight focus:outline-none" ref={sentHeadingRef} tabIndex={-1}>
          One more step: check your inbox
        </Heading>
        <p className="text-base leading-7 text-muted">
          We {status === 'sent' ? 'sent' : 'already sent'} a link to <strong className="font-semibold break-words text-paper">{email.trim()}</strong>
          {status === 'sent' ? '.' : ' a few minutes ago.'} Open it to confirm, and you are in.
        </p>
        <p className="text-sm leading-6 text-muted">Nothing after a few minutes? Look in Spam, Promotions or Updates. You can ask for a new link after 10 minutes.</p>
        <button
          className="min-h-11 cursor-pointer text-sm text-paper underline underline-offset-2"
          type="button"
          onClick={() => setStatus('idle')}
        >
          Use a different email
        </button>
      </div>
    );
  }

  const isLoading = status === 'loading';
  const errorMessage = ERROR_MESSAGES[status];

  return (
    <div className="max-w-md space-y-4">
      <div className="space-y-2">
        <Heading className={Heading === 'h1' ? 'text-[2rem] font-semibold leading-tight tracking-tight' : 'text-xl font-semibold tracking-tight'}>
          {title}
        </Heading>
        <p className="text-base leading-7 text-muted">{description}</p>
      </div>

      <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Your email</span>
          <input
            required
            aria-invalid={status === 'invalid'}
            autoComplete="email"
            className="block min-h-12 w-full rounded-xl border border-white/20 bg-canvas px-3.5 text-base text-paper placeholder:text-muted focus:border-accent focus:outline-none"
            enterKeyHint="send"
            maxLength={320}
            placeholder="you@example.com"
            readOnly={isLoading}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <div aria-hidden="true" className="hidden">
          <input autoComplete="off" name="topicRef" tabIndex={-1} type="text" value={topicRef} onChange={(e) => setTopicRef(e.target.value)} />
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base">
          <input
            checked={daily}
            className="h-5 w-5 shrink-0 cursor-pointer accent-accent"
            type="checkbox"
            onChange={(e) => setDaily(e.target.checked)}
          />
          Also send me the daily report
        </label>

        {errorMessage ? (
          <p className="text-sm text-red-400" role="alert">
            {errorMessage}
          </p>
        ) : null}

        <button
          className={getCtaClassName({ className: 'min-h-12 w-full cursor-pointer text-base font-semibold disabled:opacity-60' })}
          disabled={isLoading}
          type="submit"
        >
          {isLoading ? 'Sending…' : submitLabel}
        </button>

        <p className="text-sm text-muted">
          Unsubscribe any time.{' '}
          <Link className="text-paper underline underline-offset-2" href="/privacy">
            Privacy
          </Link>
        </p>
      </form>
    </div>
  );
}
