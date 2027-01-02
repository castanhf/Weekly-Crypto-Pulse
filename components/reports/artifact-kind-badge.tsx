import { composeClassNames } from '@/components/layout/ui-primitives';
import type { Artifact } from '@/lib/reports/artifact-types';

const KIND_BADGES: Record<Artifact['kind'], Readonly<{ label: string; className: string }>> = {
  daily: { label: 'Daily', className: 'border-accent/40 bg-accent/10 text-accent' },
  weekly: { label: 'Weekly', className: 'border-blue-400/40 bg-blue-400/10 text-blue-300' }
};

/** The same label and colour for each cadence, in the list and on the article itself. */
export function ArtifactKindBadge({ kind }: Readonly<{ kind: Artifact['kind'] }>): JSX.Element {
  const { label, className } = KIND_BADGES[kind];

  return (
    <span
      className={composeClassNames(
        'inline-flex rounded-full border px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em]',
        className
      )}
    >
      {label}
    </span>
  );
}
