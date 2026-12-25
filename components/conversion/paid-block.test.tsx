import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a className={className} href={href}>
      {children}
    </a>
  )
}));

import { PaidBlock } from '@/components/conversion/PaidBlock';
import { PRO_COMING_SOON_NOTE } from '@/components/pro/pro-cta';

const FORBIDDEN_GATING_MARKERS = /gated|paywall|locked content|preview only/i;

const expectPausedCheckout = (container: HTMLElement): void => {
  const button = screen.getByRole('button', { name: 'Coming soon' });
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute('aria-disabled', 'true');
  expect(button).not.toHaveAttribute('href');
  expect(button.className).not.toMatch(/line-through/);
  expect(screen.getByText(PRO_COMING_SOON_NOTE)).toBeInTheDocument();

  expect(container.querySelector('a[href*="stripe.com"]')).toBeNull();
  expect(screen.queryByRole('link', { name: /buy/i })).toBeNull();
  expect(container.textContent).not.toMatch(/\$\d/);
  expect(container.textContent).not.toMatch(FORBIDDEN_GATING_MARKERS);
};

describe('PaidBlock', () => {
  describe('inline variant (default)', () => {
    test('renders "The Pro Pack" eyebrow', () => {
      render(<PaidBlock />);
      expect(screen.getByText('The Pro Pack')).toBeInTheDocument();
    });

    test('renders the inline heading', () => {
      render(<PaidBlock />);
      expect(screen.getByText('The decision layer on top of the free report.')).toBeInTheDocument();
    });

    test('renders a disabled coming-soon button instead of a buy link', () => {
      const { container } = render(<PaidBlock />);
      expectPausedCheckout(container);
    });

    test('renders "Compare plans" link to /pro', () => {
      render(<PaidBlock />);
      const link = screen.getByRole('link', { name: 'Compare plans' });
      expect(link).toHaveAttribute('href', '/pro');
    });
  });

  describe('standalone variant', () => {
    test('renders the standalone heading', () => {
      render(<PaidBlock variant="standalone" />);
      expect(screen.getByText('More depth for readers who want it.')).toBeInTheDocument();
    });

    test('renders a disabled coming-soon button and no prices', () => {
      const { container } = render(<PaidBlock variant="standalone" />);
      expectPausedCheckout(container);
    });
  });
});
