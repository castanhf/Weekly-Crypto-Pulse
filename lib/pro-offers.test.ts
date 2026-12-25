import { afterEach, describe, expect, it, vi } from 'vitest';

const loadOffersModule = async (): Promise<typeof import('@/lib/pro-offers')> => import('@/lib/pro-offers');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('pro offers (checkout paused, D-19)', () => {
  it('returns both offer cards in pricing-hierarchy order', async () => {
    const { getProOfferCard, getProOfferCards } = await loadOffersModule();

    expect(getProOfferCards().map((offer) => offer.id)).toEqual(['singleIssue', 'monthlyBundle']);
    expect(getProOfferCard('singleIssue')).toMatchObject({
      id: 'singleIssue',
      pricing: { tier: 'entryOffer' },
      product: { name: 'Weekly Crypto Pulse Pro — Single Issue' }
    });
  });

  it('never exposes a Stripe Payment Link or price, even when the env vars are set', async () => {
    vi.stubEnv('STRIPE_PAYMENT_LINK_WEEKLY_PRO', 'https://buy.stripe.com/test_single');
    vi.stubEnv('STRIPE_PAYMENT_LINK_MONTHLY_BUNDLE', 'https://buy.stripe.com/test_bundle');

    const { getProOfferCards } = await loadOffersModule();
    const serialized = JSON.stringify(getProOfferCards());

    expect(serialized).not.toContain('stripe.com');
    expect(serialized).not.toMatch(/\$\d/);
  });
});
