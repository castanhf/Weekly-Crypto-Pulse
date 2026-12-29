'use client';

import { usePathname } from 'next/navigation';

import { NewsletterSignup } from '@/components/email/newsletter-signup';

/** The signup pages have their own next step, so the footer does not compete with it there. */
export function FooterSignup(): JSX.Element | null {
  return usePathname().startsWith('/subscribe') ? null : <NewsletterSignup />;
}
