'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { BITCOIN_PATH } from '@/lib/coins/bitcoin';

const REPORTS_PATH = '/reports';
const LIST_PATHS: ReadonlyArray<string | null> = [REPORTS_PATH, `${REPORTS_PATH}/archive`, BITCOIN_PATH];

export const isArticlePath = (pathname: string): boolean => pathname.startsWith(`${REPORTS_PATH}/`);

type BackToReportsProps = Readonly<{
  currentPathname: string;
}>;

/**
 * Back arrow on article pages and the archive. A reader who came from a list goes
 * back in history, which restores their place in the list. Anyone else (search,
 * email, another article) follows the plain link to the list, so the arrow never
 * leaves the site. Stays mounted on every page to remember where the reader was.
 */
export function BackToReports({ currentPathname }: BackToReportsProps): JSX.Element | null {
  const router = useRouter();
  const previousPathnameRef = useRef<string | null>(null);
  const isHistoryNavigationRef = useRef(false);
  const cameFromListRef = useRef(false);

  useEffect(() => {
    const markHistoryNavigation = (): void => {
      isHistoryNavigationRef.current = true;
    };

    window.addEventListener('popstate', markHistoryNavigation);
    return () => window.removeEventListener('popstate', markHistoryNavigation);
  }, []);

  useEffect(() => {
    if (previousPathnameRef.current === currentPathname) {
      return;
    }

    // After the browser's own back/forward, the list is not necessarily the previous entry.
    cameFromListRef.current = LIST_PATHS.includes(previousPathnameRef.current) && !isHistoryNavigationRef.current;
    isHistoryNavigationRef.current = false;
    previousPathnameRef.current = currentPathname;
  }, [currentPathname]);

  if (!isArticlePath(currentPathname)) {
    return null;
  }

  return (
    <Link
      aria-label="Back to all reports"
      className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-paper transition hover:bg-white/5"
      href={REPORTS_PATH}
      onClick={(event) => {
        const opensNewTab = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (cameFromListRef.current && !opensNewTab) {
          event.preventDefault();
          router.back();
        }
      }}
    >
      <svg
        aria-hidden="true"
        fill="none"
        height="20"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 20 20"
        width="20"
      >
        <path d="M12 3L5 10l7 7" />
      </svg>
    </Link>
  );
}
