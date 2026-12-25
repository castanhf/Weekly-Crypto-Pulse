import {
  PRO_PRODUCT_IDS,
  getProProductDefinition,
  type ProProductDefinition,
  type ProProductId
} from '@/domain/pro-product';
import { getProPricingDefinition, type ProPricingDefinition } from '@/domain/pro-pricing';

// Checkout is paused (D-19) until release 3.0 decides the paid model.
// Offer cards carry no checkout target, so no page can render a Stripe
// Payment Link. The STRIPE_PAYMENT_LINK_* env vars may stay configured;
// nothing reads them for rendering while checkout is paused.

export type ProOfferCard = Readonly<{
  id: ProProductId;
  product: ProProductDefinition;
  pricing: ProPricingDefinition;
}>;

const createProOfferCard = (productId: ProProductId): ProOfferCard => ({
  id: productId,
  product: getProProductDefinition(productId),
  pricing: getProPricingDefinition(productId)
});

export const getProOfferCard = (productId: ProProductId): ProOfferCard => createProOfferCard(productId);

export const getProOfferCards = (): ReadonlyArray<ProOfferCard> => PRO_PRODUCT_IDS.map(createProOfferCard);
