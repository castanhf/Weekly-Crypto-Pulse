import { composeClassNames } from '@/components/layout/ui-primitives';

// Checkout is paused (D-19): every former buy CTA renders this disabled,
// link-free button instead. No Stripe Payment Link is ever rendered.

export const PRO_COMING_SOON_NOTE =
  "Premium plans — coming soon. We're building deeper analysis for readers who want more.";

// `dark` sits on the site's dark surfaces; `light` on paper-coloured cards.
type ProComingSoonTone = 'dark' | 'light';

const DISABLED_CTA_BASE_CLASS_NAME =
  'inline-flex min-h-11 cursor-not-allowed select-none items-center justify-center rounded-xl border px-4 py-3 text-center text-sm font-medium';

const DISABLED_CTA_TONE_CLASS_NAMES: Record<ProComingSoonTone, string> = {
  dark: 'border-white/10 bg-white/10 text-paper/50',
  light: 'border-ink/10 bg-ink/10 text-ink/50'
};

const NOTE_TONE_CLASS_NAMES: Record<ProComingSoonTone, string> = {
  dark: 'text-muted',
  light: 'text-ink/65'
};

type ProComingSoonCtaProps = Readonly<{
  label?: string;
  tone?: ProComingSoonTone;
  fullWidth?: boolean;
  showNote?: boolean;
}>;

export function ProComingSoonCta({
  label = 'Coming soon',
  tone = 'dark',
  fullWidth = false,
  showNote = true
}: ProComingSoonCtaProps): JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <button
        aria-disabled="true"
        className={composeClassNames(
          DISABLED_CTA_BASE_CLASS_NAME,
          DISABLED_CTA_TONE_CLASS_NAMES[tone],
          fullWidth ? 'w-full sm:w-auto' : 'w-fit'
        )}
        disabled
        type="button"
      >
        {label}
      </button>
      {showNote ? (
        <p className={composeClassNames('max-w-md text-sm leading-6', NOTE_TONE_CLASS_NAMES[tone])}>{PRO_COMING_SOON_NOTE}</p>
      ) : null}
    </div>
  );
}
