'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { BackToReports } from '@/components/layout/back-to-reports';
import { HeaderMenu } from '@/components/layout/header-menu';
import { pageContainerClassName } from '@/components/layout/page-shell';
import { composeClassNames, getCtaClassName } from '@/components/layout/ui-primitives';
import { siteConfig } from '@/lib/site';

type NavItem = Readonly<{
  href: string;
  label: string;
  isEmphasized?: boolean;
  matchPaths?: ReadonlyArray<string>;
  matchPrefixes?: ReadonlyArray<string>;
}>;

const navItems: readonly NavItem[] = [
  { href: '/reports', label: 'Reports', matchPaths: ['/reports'], matchPrefixes: ['/reports/'] },
  { href: '/pro', label: 'Pro', isEmphasized: true, matchPaths: ['/pro'], matchPrefixes: ['/pro/'] }
] as const;

const normalizePathname = (pathname: string): string => {
  if (pathname === '/') {
    return pathname;
  }

  return pathname.replace(/\/+$/, '');
};

const isNavItemActive = (item: NavItem, currentPathname: string): boolean => {
  const exactPaths = item.matchPaths ?? [item.href];
  const prefixPaths = item.matchPrefixes ?? [];

  return exactPaths.includes(currentPathname) || prefixPaths.some((prefixPath) => currentPathname.startsWith(prefixPath));
};

const NAV_ITEM_BASE = 'inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition max-[359px]:px-2.5 sm:px-4';

const getNavItemClassName = (item: NavItem, isActive: boolean): string => {
  if (item.isEmphasized) {
    // Pro is always shown as an accent button — it's a purchase CTA, not just a nav link.
    // Full brightness when active (you're on /pro); dimmed accent border when inactive.
    if (isActive) {
      return getCtaClassName({
        className: 'whitespace-nowrap px-3 py-2.5 ring-2 ring-accent/50 ring-offset-1 ring-offset-surface',
        tone: 'primary'
      });
    }
    return composeClassNames(
      NAV_ITEM_BASE,
      'border border-accent/35 font-medium text-accent/75 hover:border-accent/60 hover:text-accent'
    );
  }

  // Regular nav items use a semantic "current page" indicator — a subtle white-glass
  // pill — rather than the orange CTA button style (which signals "buy", not "you are here").
  if (isActive) {
    return composeClassNames(NAV_ITEM_BASE, 'bg-white/[0.08] font-semibold text-paper');
  }

  return composeClassNames(NAV_ITEM_BASE, 'font-medium text-paper/60 hover:bg-white/5 hover:text-paper');
};

export function Header(): JSX.Element {
  const pathname = normalizePathname(usePathname() ?? '/');
  // The signup pages ask for one thing only, so nothing in the header competes with it.
  const isSignupStep = pathname.startsWith('/subscribe/');

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-canvas/95 backdrop-blur-xl supports-[backdrop-filter]:bg-canvas/88">
      <div className={`${pageContainerClassName} flex h-15 items-center justify-between gap-2`}>
        <div className="flex items-center">
          <BackToReports currentPathname={pathname} />
          <Link
            className="inline-flex min-h-11 items-center whitespace-nowrap text-[1.05rem] max-[359px]:text-[0.95rem] font-semibold tracking-tight text-paper sm:text-xl"
            href="/reports"
          >
            {siteConfig.name}
          </Link>
        </div>

        {!isSignupStep && (
          <nav aria-label="Primary navigation" className="-mr-2 flex items-center gap-1 sm:gap-2">
            <ul className="flex items-center gap-1 sm:gap-2">
              {navItems.map((item) => {
                const isActive = isNavItemActive(item, pathname);

                return (
                  <li key={item.href}>
                    <Link aria-current={isActive ? 'page' : undefined} className={getNavItemClassName(item, isActive)} href={item.href}>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <HeaderMenu currentPathname={pathname} key={pathname} />
          </nav>
        )}
      </div>
    </header>
  );
}
