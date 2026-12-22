import { SHOP_IDS } from './policies';
import { normaliseTitle, titleKey } from './similar';
import type { Offer, OfferCondition, RetailerId, ShopId } from './types';

export interface ProductGroup {
  key: string;
  title: string;
  offers: Offer[];
  image?: string;
  /** Lowest price across every shop that has the item (new or used). */
  lowest: number;
  /** Cheapest offer that is not second-hand. */
  cheapestNew?: Offer;
}

export interface ManualPrice {
  price: number;
  checkedAt: string;
}

function tokensOf(title: string): string[] {
  const normalised = normaliseTitle(title);
  return normalised ? normalised.split(' ') : [];
}

/**
 * True when one title is a word-for-word prefix of the other, and the extra
 * words do not start with a bare model number. That keeps "Apple AirPods Pro"
 * and "Apple AirPods Pro 3" apart, but lets "Apple AirPods Pro 3" join a CeX
 * title like "Apple AirPods Pro 3 A3063+A3064 In-Ear ..., A".
 */
function prefixCompatible(a: string[], b: string[]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 2 || short.length === long.length) return false;
  for (let i = 0; i < short.length; i += 1) {
    if (short[i] !== long[i]) return false;
  }
  return !/^\d+$/.test(long[short.length]);
}

/**
 * Group offers for the same item across shops. Titles that are the same, or
 * where one is a safe word-prefix of the other, go in one group. Offers are
 * sorted by price (lowest first).
 */
export function groupOffers(offers: Offer[]): ProductGroup[] {
  const ordered = [...offers].sort((a, b) => tokensOf(a.title).length - tokensOf(b.title).length);
  const entries: Array<{ group: ProductGroup; tokens: string[] }> = [];

  for (const offer of ordered) {
    const tokens = tokensOf(offer.title);
    if (tokens.length === 0) continue;
    const joined = tokens.join(' ');
    const found =
      entries.find((entry) => entry.tokens.join(' ') === joined) ??
      entries.find((entry) => prefixCompatible(entry.tokens, tokens));
    if (found) {
      found.group.offers.push(offer);
      if (!found.group.image && offer.image) found.group.image = offer.image;
    } else {
      entries.push({
        tokens,
        group: {
          key: titleKey(offer.title),
          title: offer.title,
          offers: [offer],
          image: offer.image,
          lowest: offer.price,
        },
      });
    }
  }

  const list = entries.map((entry) => entry.group);
  for (const group of list) {
    group.offers.sort((a, b) => a.price - b.price);
    group.lowest = group.offers[0].price;
    group.cheapestNew = group.offers.find((o) => o.condition !== 'used');
  }
  return list;
}

/** Clear condition text shown next to a price. */
export function conditionLabel(offer: Pick<Offer, 'condition' | 'grade' | 'source'>): string {
  if (offer.source === 'manual') return 'Price you entered';
  if (offer.condition === 'used') {
    return offer.grade ? `Used (second-hand) · Grade ${offer.grade}` : 'Used (second-hand)';
  }
  return 'New';
}

export function isUsed(offer: Pick<Offer, 'condition'>): boolean {
  return offer.condition === 'used';
}

/** Offers for one group, plus any price Ani typed in for a blocked retailer. */
export function offersForGroup(
  group: ProductGroup,
  manualPrices: Record<string, ManualPrice>,
  searchUrls: Record<ShopId, string>,
): Offer[] {
  const offers = [...group.offers];
  const have = new Set(offers.map((o) => o.retailer));
  for (const retailer of SHOP_IDS) {
    if (have.has(retailer)) continue;
    const manual = manualPrices[`${group.key}|${retailer}`];
    if (!manual) continue;
    offers.push({
      retailer,
      title: group.title,
      price: manual.price,
      url: searchUrls[retailer],
      checkedAt: manual.checkedAt,
      source: 'manual',
      condition: 'new',
      note: 'Price you entered',
    });
  }
  return offers.sort((a, b) => a.price - b.price);
}

/** Brand is the first word of the title. Used for retailer brand exclusions. */
export function brandOf(title: string): string {
  return (title.trim().split(/\s+/)[0] ?? '').toLowerCase();
}

export type { OfferCondition, RetailerId, ShopId };
