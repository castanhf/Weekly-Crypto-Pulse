'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';

import { composeClassNames } from '@/components/layout/ui-primitives';

// Secondary pages: reachable from every page without taking reading space.
export const SECONDARY_NAV_ITEMS = [
  { href: '/methodology', label: 'Methodology' },
  { href: '/disclaimer', label: 'Disclaimer' },
  { href: '/contact', label: 'Contact' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' }
] as const;

type HeaderMenuProps = Readonly<{
  currentPathname: string;
}>;

/** Render with `key={pathname}` so that navigating always leaves the menu closed. */
export function HeaderMenu({ currentPathname }: HeaderMenuProps): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const closeOnOutsidePress = (event: PointerEvent): void => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', closeOnOutsidePress);
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div
      className="relative"
      ref={containerRef}
      onBlur={(event) => {
        // Tabbing past the last link closes the menu instead of leaving it over the page.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          setIsOpen(false);
        }
      }}
    >
      <button
        aria-controls={panelId}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close menu' : 'Open menu'}
        className={composeClassNames(
          'inline-flex h-11 w-11 items-center justify-center rounded-xl text-paper transition hover:bg-white/5',
          isOpen && 'bg-white/[0.08]'
        )}
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        <svg aria-hidden="true" fill="none" height="20" stroke="currentColor" strokeLinecap="round" strokeWidth="2" viewBox="0 0 20 20" width="20">
          <path d={isOpen ? 'M4 4l12 12M16 4L4 16' : 'M2 5h16M2 10h16M2 15h16'} />
        </svg>
      </button>

      <ul
        className="absolute right-0 top-[calc(100%+0.5rem)] w-52 rounded-2xl border border-white/15 bg-surface p-1.5 shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
        hidden={!isOpen}
        id={panelId}
      >
        {SECONDARY_NAV_ITEMS.map((item) => {
          const isActive = item.href === currentPathname;

          return (
            <li key={item.href}>
              <Link
                aria-current={isActive ? 'page' : undefined}
                className={composeClassNames(
                  'flex min-h-11 items-center rounded-xl px-3.5 text-[0.95rem] transition hover:bg-white/5',
                  isActive ? 'bg-white/[0.08] font-semibold text-paper' : 'text-paper/80 hover:text-paper'
                )}
                href={item.href}
                onClick={() => setIsOpen(false)}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
