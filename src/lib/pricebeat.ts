import { POLICIES, type RetailerPolicy } from './policies';
import type { RetailerId } from './types';

export interface PriceBeatInput {
  /** Retailer Ani wants to buy from. */
  target: RetailerId;
  /** Current price at the target retailer (AUD). */
  targetPrice: number;
  /** Advertised competitor price (AUD, including GST). */
  competitorPrice: number;
  /** Competitor delivery charge for an online price (AUD, optional). */
  competitorDelivery?: number;
  /** Brand, when known. Used for retailer brand exclusions. */
  brand?: string;
  /** Name of the competitor, for display only. */
  competitorName?: string;
}

export type PriceBeatOutcome = 'already-cheaper' | 'match' | 'beat' | 'not-eligible';

export interface PriceBeatResult {
  target: RetailerId;
  policy: RetailerPolicy;
  eligible: boolean;
  outcome: PriceBeatOutcome;
  /** What Ani would pay at the target retailer if the claim is approved. */
  priceYouPay: number;
  /** Competitor price plus delivery, where the retailer's terms add delivery. */
  competitorEffective: number;
  savings: number;
  /** Extra saving above the competitor price. Zero unless the retailer publishes a rule. */
  beatExtra: number;
  beatPercent: number | null;
  headline: string;
  reasons: string[];
  notes: string[];
  steps: string[];
  conditions: string[];
  exclusions: string[];
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function money(value: number): string {
  return `$${roundMoney(value).toFixed(2)}`;
}

/**
 * Work out the price-beat result for one retailer.
 *
 * Only published public rules are used (each recorded in POLICIES with the
 * date its policy page was read):
 * - JB Hi-Fi, Harvey Norman, Bing Lee, BCF and Rebel Sport match the lower
 *   price (no percentage).
 * - The Good Guys says it will beat a lower price but publishes no fixed
 *   percentage, so the result is the lower price and the team sets the final price.
 * - Anaconda publishes a 10% Lowest Price Guarantee: it beats the competitor's
 *   final price (including delivery) by 10%, in store and before purchase only.
 * - All except Harvey Norman add the competitor's delivery cost. Harvey Norman
 *   excludes pricing that includes delivery or installation.
 */
export function calcPriceBeat(input: PriceBeatInput): PriceBeatResult {
  const policy = POLICIES[input.target];

  if (!Number.isFinite(input.targetPrice) || input.targetPrice <= 0) {
    throw new RangeError('Target price must be more than $0.');
  }
  if (!Number.isFinite(input.competitorPrice) || input.competitorPrice <= 0) {
    throw new RangeError('Competitor price must be more than $0.');
  }
  const rawDelivery = input.competitorDelivery ?? 0;
  if (!Number.isFinite(rawDelivery) || rawDelivery < 0) {
    throw new RangeError('Delivery must be $0 or more.');
  }

  const targetPrice = roundMoney(input.targetPrice);
  const competitorPrice = roundMoney(input.competitorPrice);
  const delivery = roundMoney(rawDelivery);
  const brand = (input.brand ?? '').trim().toLowerCase().split(/\s+/)[0] ?? '';
  const competitorName = (input.competitorName ?? '').trim() || 'the competitor';

  const deliveryAdded = policy.addsCompetitorDelivery ? delivery : 0;
  const competitorEffective = roundMoney(competitorPrice + deliveryAdded);

  const base = {
    target: input.target,
    policy,
    competitorEffective,
    beatPercent: policy.publishedBeatPercent,
    steps: [...policy.claim],
    conditions: [...policy.conditions],
    exclusions: [...policy.exclusions],
  };

  const notes: string[] = [];
  if (policy.addsCompetitorDelivery) {
    notes.push(
      delivery > 0
        ? `${policy.name} includes the competitor's ${money(delivery)} delivery charge in the comparison.`
        : `${policy.name} includes any competitor delivery charge in the comparison. Add it above if the online price has delivery.`,
    );
  } else {
    notes.push(`${policy.name} excludes pricing with included delivery or installation, so delivery is not added.`);
  }
  if (policy.claimWindowDays > 0) {
    notes.push(`You can ask at the time of purchase, or within ${policy.claimWindowDays} days after purchase for a refund of the difference.`);
  }
  if (policy.id === 'bing') {
    notes.push('Not available if you pay with Afterpay, Zip Pay, Zip Money or finance.');
  }
  if (policy.id === 'tgg') {
    notes.push('The Good Guys publishes no fixed Price Beat percentage. This is the lower price; the team sets the final price.');
  }
  if (policy.publishedBeatPercent !== null) {
    notes.push(
      `${policy.name} publishes a ${policy.publishedBeatPercent}% beat on the competitor's final price${policy.addsCompetitorDelivery ? ' (including delivery)' : ''}.`,
    );
    if (policy.id === 'anaconda') {
      notes.push('The Anaconda 10% guarantee is in store only and must be claimed before you buy. It is not available online or after purchase.');
    }
  }
  if (policy.afterPurchase) notes.push(policy.afterPurchase);

  const excluded = brand.length > 0 && (policy.excludedBrands ?? []).some((b) => brand === b);
  if (excluded) {
    const brandLabel = brand.charAt(0).toUpperCase() + brand.slice(1);
    return {
      ...base,
      eligible: false,
      outcome: 'not-eligible',
      priceYouPay: targetPrice,
      savings: 0,
      beatExtra: 0,
      headline: `${policy.name} does not price match ${brandLabel} products.`,
      reasons: [`${brandLabel} is on ${policy.name}'s excluded brand list (agency or proforma brand).`],
      notes,
    };
  }

  if (competitorEffective >= targetPrice) {
    const same = Math.abs(competitorEffective - targetPrice) < 0.005;
    return {
      ...base,
      eligible: false,
      outcome: 'already-cheaper',
      priceYouPay: targetPrice,
      savings: 0,
      beatExtra: 0,
      headline: same
        ? `${policy.name} is already at the same price. No claim needed.`
        : `${policy.name} is already cheaper at ${money(targetPrice)}. No claim needed.`,
      reasons: [
        `The competitor price (${money(competitorEffective)} with delivery) is not lower than ${money(targetPrice)}.`,
      ],
      notes,
    };
  }

  const outcome: PriceBeatOutcome = policy.beatType === 'beat' ? 'beat' : 'match';
  // Extra saving above the competitor price. Only a percentage the retailer
  // itself publishes is applied (Anaconda: 10%).
  const beatExtra =
    policy.publishedBeatPercent !== null ? roundMoney((competitorEffective * policy.publishedBeatPercent) / 100) : 0;
  const priceYouPay = roundMoney(competitorEffective - beatExtra);
  const savings = roundMoney(targetPrice - priceYouPay);

  const headline =
    outcome === 'match'
      ? `${policy.name} should match ${competitorName}: you pay ${money(priceYouPay)}.`
      : policy.publishedBeatPercent !== null
        ? `${policy.name} should beat it by ${policy.publishedBeatPercent}%: ask for ${money(priceYouPay)}.`
        : `${policy.name} Price Beat: ask for about ${money(priceYouPay)}.`;

  return {
    ...base,
    eligible: true,
    outcome,
    priceYouPay,
    savings,
    beatExtra,
    headline,
    reasons: [],
    notes,
  };
}
