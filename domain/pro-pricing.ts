import type { ProProductId } from '@/domain/pro-product';

export type ProPricingTier = 'entryOffer' | 'bestValueOffer';

export type ProPricingDefinition = Readonly<{
  productId: ProProductId;
  tier: ProPricingTier;
  valueLabel: string;
  comparisonHint: string;
}>;

const createPricingDefinition = (pricingDefinition: ProPricingDefinition): ProPricingDefinition => pricingDefinition;

export const PRO_PRICING_CONFIG: Readonly<Record<ProProductId, ProPricingDefinition>> = {
  singleIssue: createPricingDefinition({
    productId: 'singleIssue',
    tier: 'entryOffer',
    valueLabel: 'Entry offer',
    comparisonHint: 'Use when the free orientation is clear but you still need one issue turned into a decision.'
  }),
  monthlyBundle: createPricingDefinition({
    productId: 'monthlyBundle',
    tier: 'bestValueOffer',
    valueLabel: 'Best value',
    comparisonHint: 'Four issues connected, plus the continuity layer and month-end synthesis that a single issue does not provide.'
  })
} as const;

export const PRO_PRICING_HIERARCHY: ReadonlyArray<ProProductId> = ['singleIssue', 'monthlyBundle'];

export const getProPricingDefinition = (productId: ProProductId): ProPricingDefinition => PRO_PRICING_CONFIG[productId];
