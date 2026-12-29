import type { ReactNode } from 'react';

export function ComingSoonBadge({ children = 'Coming soon' }: Readonly<{ children?: ReactNode }>): JSX.Element {
  return (
    <p className="w-fit rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-accent">
      {children}
    </p>
  );
}
