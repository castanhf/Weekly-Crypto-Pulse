import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { PaidBlock } from '@/components/conversion/PaidBlock';

const FORBIDDEN_GATING_MARKERS = /gated|paywall|locked content|preview only/i;

test('leads to the waitlist, with no checkout, price or gating language', () => {
  const { container } = render(<PaidBlock />);

  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(screen.getByRole('link', { name: 'Join the waitlist' })).toHaveAttribute('href', '/pro');
  expect(container.textContent).not.toMatch(/\$\d/);
  expect(container.textContent).not.toMatch(FORBIDDEN_GATING_MARKERS);
});
