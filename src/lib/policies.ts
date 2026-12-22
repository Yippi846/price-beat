import type { RetailerId, ShopId } from './types';

export interface RetailerPolicy {
  id: RetailerId;
  name: string;
  policyName: string;
  sourceUrl: string;
  /** Date the public policy page was read for this app. */
  checkedOn: string;
  /** match = retailer matches the lower price. beat = retailer says it will beat it. */
  beatType: 'match' | 'beat';
  /** Only set when the retailer publishes a fixed percentage or dollar rule. */
  publishedBeatPercent: number | null;
  /** True when the retailer's public terms add the competitor's delivery charge. */
  addsCompetitorDelivery: boolean;
  /** Days after purchase when a claim is still allowed. 0 = before purchase only. */
  claimWindowDays: number;
  summary: string;
  claim: string[];
  conditions: string[];
  exclusions: string[];
  /** Brands the retailer names as excluded from price matching. */
  excludedBrands?: string[];
  afterPurchase?: string;
}

const READ_ON = '2026-12-22';

export const POLICIES: Record<RetailerId, RetailerPolicy> = {
  jb: {
    id: 'jb',
    name: 'JB Hi-Fi',
    policyName: 'JB Deal price match',
    sourceUrl: 'https://www.jbhifi.com.au/pages/help-and-support/what-is-the-jb-hi-fi-price-match-policy',
    checkedOn: READ_ON,
    beatType: 'match',
    publishedBeatPercent: null,
    addsCompetitorDelivery: true,
    claimWindowDays: 0,
    summary: 'JB Hi-Fi matches the competitor price. It does not publish a percentage it beats by.',
    claim: [
      'Ask for a "JB Deal" in store, on JB Hi-Fi live chat, or call 13 52 44.',
      'Show the competitor product, price and website (link or screenshot).',
      'JB Hi-Fi checks the competitor price and stock before it approves the match.',
    ],
    conditions: [
      'The product must be identical and in stock at the competitor and at the relevant JB Hi-Fi store.',
      'The competitor price must be verifiable by JB Hi-Fi.',
      'Online price comparisons include the competitor delivery cost.',
    ],
    exclusions: [
      'Cashback offers and store credit',
      'Bonus, bundled and coupon promotions',
      'Grey or direct import products not sold by an authorised Australian reseller',
      'Commercial orders',
      'Competitor advertising errors',
      'Members-only or subscription prices',
      'Third-party JB Hi-Fi Marketplace products',
      'Competitor clearance products or limited/restricted quantity offers',
    ],
  },
  tgg: {
    id: 'tgg',
    name: 'The Good Guys',
    policyName: 'Price Beat',
    sourceUrl: 'https://www.thegoodguys.com.au/whats-new/10-ways-to-pay-less-at-the-good-guys',
    checkedOn: READ_ON,
    beatType: 'beat',
    publishedBeatPercent: null,
    addsCompetitorDelivery: true,
    claimWindowDays: 0,
    summary:
      'The Good Guys says it will beat a lower advertised price. It does not publish a fixed percentage, so this app shows the lower price as an estimate.',
    claim: [
      'Use the Price Beat button on The Good Guys product page, or call 1300 942 765, or ask in store.',
      'Give the lower advertised price and the competitor details.',
      'The team confirms the Price Beat price before you buy.',
    ],
    conditions: [
      'Same brand and model, with an Australian manufacturer warranty.',
      'Product must be available for immediate delivery or purchase.',
      'The Good Guys checks monitored competitor prices twice a day at nine retailers (including JB Hi-Fi, Harvey Norman, Bing Lee, Officeworks and Appliances Online).',
      'Final Price Beat price is set by The Good Guys.',
    ],
    exclusions: [
      'Clearance items and marketplace sellers',
      'Promo-code or finance offers (unless the offer says otherwise)',
      'Competitors outside the monitored list',
    ],
    afterPurchase:
      'Gold Service Extras members can also claim 120% of the difference as store credit within 30 days, if the price drops at The Good Guys or an approved competitor. Claim online.',
  },
  hn: {
    id: 'hn',
    name: 'Harvey Norman',
    policyName: 'Shop With Confidence Price Guarantee',
    sourceUrl: 'https://www.harveynorman.com.au/customer-service/price-match-guarantee',
    checkedOn: READ_ON,
    beatType: 'match',
    publishedBeatPercent: null,
    addsCompetitorDelivery: false,
    claimWindowDays: 7,
    summary: 'Harvey Norman matches genuine advertised prices from leading Australian retailers. It does not beat them.',
    claim: [
      'Before you buy: show proof in store, or give it to a Harvey Norman Online Live Chat team member.',
      'Proof is the competitor current advertisement or website address, with the offer end date and terms.',
      'Harvey Norman checks the price and stock, then matches it or creates an offer at the lower price.',
      'Already bought? Ask within 7 days after purchase for a refund of the difference.',
    ],
    conditions: [
      'Identical product, in stock with the competitor and available for immediate sale.',
      'Same payment method (and same term if you use an Interest Free plan).',
      'Genuine advertised price from a leading Australian in-store or online retailer.',
    ],
    exclusions: [
      'Offers with cashback, bonus, bulk purchase, quantity limits or packages',
      'Pricing with included delivery or installation',
      'Trade, special event, club or membership offers',
      'Clearance, seconds, refurbished, ex-demonstration or display products',
      'Third-party marketplace, auction or classifieds sellers',
      'Grey market or overseas distributor products',
      'Pricing errors and prices set significantly below RRP or market value',
    ],
  },
  bing: {
    id: 'bing',
    name: 'Bing Lee',
    policyName: 'Price Match',
    sourceUrl: 'https://www.binglee.com.au/articles/help/competitor-pricing-policy',
    checkedOn: READ_ON,
    beatType: 'match',
    publishedBeatPercent: null,
    addsCompetitorDelivery: true,
    claimWindowDays: 0,
    summary: 'Bing Lee matches a lower price from a qualifying Australian retailer. It does not beat it. Some brands are excluded.',
    claim: [
      'Ask at the time of purchase: in store, on Bing Lee online chat, or call 1300 609 228.',
      'Show the competitor advertised price and product link.',
      'Bing Lee verifies the price and stock, then matches it.',
    ],
    conditions: [
      'Competitor is a registered Australian business with an ABN and GST, and at least two physical stores in Australia under its own name.',
      'Identical brand, model, series, specification, features, colour, year and condition.',
      'In stock at the competitor and at Bing Lee, not on back order.',
      'Competitor price includes GST and any delivery and handling charge.',
      'Online competitors must offer immediate courier or Australia Post delivery.',
    ],
    exclusions: [
      'Purchases using buy now, pay later or finance (Zip Pay, Zip Money, Afterpay, finance)',
      'eBay, classifieds, auction, group buying, clearance and daily deal sites',
      'Bundled, bonus, gift card, coupon or member-only offers',
      'Competitor clearance, display stock, liquidation, limited stock or sell-downs',
      'Grey imports and wholesale distributors',
      'Apple, Dyson, Asko, Miele and all other agency or proforma brands',
    ],
    excludedBrands: ['apple', 'dyson', 'asko', 'miele'],
  },
};

/** Price-beat targets: only retailers whose published policy includes a price-beat claim. */
export const RETAILER_IDS: RetailerId[] = ['jb', 'tgg', 'hn', 'bing'];

export interface ShopInfo {
  id: ShopId;
  name: string;
  /** True only for the four price-beat retailers. */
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
  'hn',
  'bing',
  'ebay',
  'kogan',
  'bigw',
  'target',
  'mightyape',
  'gamesmen',
];

/** Shops that help find a cheaper price. They are not price-beat targets. */
export const COMPARE_SHOP_IDS: ShopId[] = ['officeworks', 'amazon', 'cex'];

export const SHOPS: Record<ShopId, ShopInfo> = {
  jb: { id: 'jb', name: 'JB Hi-Fi', priceBeat: true, live: true },
  tgg: { id: 'tgg', name: 'The Good Guys', priceBeat: true, live: true },
  hn: { id: 'hn', name: 'Harvey Norman', priceBeat: true, live: false },
  bing: { id: 'bing', name: 'Bing Lee', priceBeat: true, live: false },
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
