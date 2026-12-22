import type { RetailerId, ShopId } from './types';

export type { RetailerPolicy } from './policyData';
export { POLICIES } from './policyData';

/** Price-beat targets: only retailers whose own published policy includes a price-beat claim. */
export const RETAILER_IDS: RetailerId[] = ['jb', 'tgg', 'hn', 'bing', 'bcf', 'rebel', 'anaconda'];

export interface ShopInfo {
  id: ShopId;
  name: string;
  /** True only when the shop's own published policy has a price-beat claim. */
  priceBeat: boolean;
  /** True when the shop is read live for search results. */
  live: boolean;
  note?: string;
}

/**
 * All shops the app knows about, in display order: live price shops first,
 * then shops that block automated price reads.
 */
export const SHOP_IDS: ShopId[] = [
  'jb',
  'tgg',
  'officeworks',
  'amazon',
  'cex',
  'bcf',
  'rebel',
  'anaconda',
  'hn',
  'bing',
  'ebay',
  'kogan',
  'bigw',
  'target',
  'mightyape',
  'gamesmen',
];

/** Shops that help find a cheaper price and are not price-beat targets. */
export const COMPARE_SHOP_IDS: ShopId[] = ['officeworks', 'amazon', 'cex'];

export const SHOPS: Record<ShopId, ShopInfo> = {
  jb: { id: 'jb', name: 'JB Hi-Fi', priceBeat: true, live: true },
  tgg: { id: 'tgg', name: 'The Good Guys', priceBeat: true, live: true },
  hn: { id: 'hn', name: 'Harvey Norman', priceBeat: true, live: false },
  bing: { id: 'bing', name: 'Bing Lee', priceBeat: true, live: false },
  bcf: { id: 'bcf', name: 'BCF', priceBeat: true, live: true },
  rebel: { id: 'rebel', name: 'Rebel Sport', priceBeat: true, live: true },
  anaconda: { id: 'anaconda', name: 'Anaconda', priceBeat: true, live: true },
  officeworks: { id: 'officeworks', name: 'Officeworks', priceBeat: false, live: true, note: 'For finding a cheaper price. Not a price-beat target.' },
  amazon: { id: 'amazon', name: 'Amazon AU', priceBeat: false, live: true, note: 'For finding a cheaper price. Not a price-beat target.' },
  cex: {
    id: 'cex',
    name: 'CeX',
    priceBeat: false,
    live: true,
    note: 'CeX sells second-hand goods. The price is for the grade shown. Used prices are not like-for-like with new stock.',
  },
  ebay: { id: 'ebay', name: 'eBay AU', priceBeat: false, live: false },
  kogan: { id: 'kogan', name: 'Kogan', priceBeat: false, live: false },
  bigw: { id: 'bigw', name: 'Big W', priceBeat: false, live: false },
  target: { id: 'target', name: 'Target', priceBeat: false, live: false },
  mightyape: { id: 'mightyape', name: 'Mighty Ape', priceBeat: false, live: false },
  gamesmen: { id: 'gamesmen', name: 'The Gamesmen', priceBeat: false, live: false },
};

/** Plain reason shown when a shop is known to block automated price reads. */
export const BLOCKED_SHOP_REASONS: Partial<Record<ShopId, string>> = {
  hn: 'Harvey Norman blocks automated price reads (bot check).',
  bing: 'Bing Lee blocks automated price reads (HTTP 403).',
  ebay: 'eBay AU blocks automated price reads (HTTP 403).',
  kogan: 'Kogan blocks automated price reads (HTTP 403).',
  bigw: 'Big W does not answer automated price reads.',
  target: 'Target blocks automated price reads (HTTP 429).',
  mightyape: 'Mighty Ape blocks automated price reads (HTTP 403).',
  gamesmen: 'The Gamesmen does not answer automated price reads.',
};

export const BLOCKED_SHOP_TAIL = 'Open the search link and type the price you see.';

export function isRetailerId(value: string): value is RetailerId {
  return (RETAILER_IDS as string[]).includes(value);
}

export function isShopId(value: string): value is ShopId {
  return (SHOP_IDS as string[]).includes(value);
}

export function retailerName(id: ShopId): string {
  return SHOPS[id].name;
}

/** Only these product links can be re-read for a bookmark price refresh. */
export function canRefreshPrice(id: ShopId): boolean {
  return id === 'jb' || id === 'tgg' || id === 'cex';
}

export function directSearchUrl(retailer: ShopId, query: string): string {
  const q = encodeURIComponent(query.trim());
  switch (retailer) {
    case 'jb':
      return `https://www.jbhifi.com.au/search?query=${q}`;
    case 'tgg':
      return `https://www.thegoodguys.com.au/search?q=${q}`;
    case 'hn':
      return `https://www.harveynorman.com.au/catalogsearch/result/?q=${q}`;
    case 'bing':
      return `https://www.binglee.com.au/search?q=${q}`;
    case 'officeworks':
      return `https://www.officeworks.com.au/shop/officeworks/search?q=${q}`;
    case 'amazon':
      return `https://www.amazon.com.au/s/?k=${q}`;
    case 'cex':
      return `https://au.webuy.com/search?stext=${q}`;
    case 'bcf':
      return `https://www.bcf.com.au/search?q=${q}`;
    case 'rebel':
      return `https://www.rebelsport.com.au/search?q=${q}`;
    case 'anaconda':
      return `https://www.anacondastores.com/search?q=${q}`;
    case 'ebay':
      return `https://www.ebay.com.au/sch/i.html?_nkw=${q}`;
    case 'kogan':
      return `https://www.kogan.com/au/search/?q=${q}`;
    case 'bigw':
      return `https://www.bigw.com.au/search?q=${q}`;
    case 'target':
      return `https://www.target.com.au/search?query=${q}`;
    case 'mightyape':
      return `https://www.mightyape.com.au/search?q=${q}`;
    case 'gamesmen':
      return `https://www.thegamesmen.com.au/catalogsearch/result/?q=${q}`;
  }
}
