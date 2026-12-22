import { RETAILER_IDS } from './policies';
import { titleKey } from './similar';
import type { Offer, RetailerId } from './types';

export interface ProductGroup {
  key: string;
  title: string;
  offers: Offer[];
  image?: string;
  lowest: number;
}

export interface ManualPrice {
  price: number;
  checkedAt: string;
}

/** Group offers that have the same normalised title (same model, sold by different shops). */
export function groupOffers(offers: Offer[]): ProductGroup[] {
  const groups = new Map<string, ProductGroup>();
  for (const offer of offers) {
    const key = titleKey(offer.title);
    if (!key) continue;
    const existing = groups.get(key);
    if (existing) {
      existing.offers.push(offer);
      if (!existing.image && offer.image) existing.image = offer.image;
    } else {
      groups.set(key, {
        key,
        title: offer.title,
        offers: [offer],
        image: offer.image,
        lowest: offer.price,
      });
    }
  }
  const list = [...groups.values()];
  for (const group of list) {
    group.offers.sort((a, b) => a.price - b.price);
    group.lowest = group.offers[0].price;
  }
  return list;
}

/** Offers for one group, plus any price Ani typed in for a blocked retailer. */
export function offersForGroup(
  group: ProductGroup,
  manualPrices: Record<string, ManualPrice>,
  searchUrls: Record<RetailerId, string>,
): Offer[] {
  const offers = [...group.offers];
  const have = new Set(offers.map((o) => o.retailer));
  for (const retailer of RETAILER_IDS) {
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
      note: 'Price you entered',
    });
  }
  return offers.sort((a, b) => a.price - b.price);
}

/** Brand is the first word of the title. Used for retailer brand exclusions. */
export function brandOf(title: string): string {
  return (title.trim().split(/\s+/)[0] ?? '').toLowerCase();
}
