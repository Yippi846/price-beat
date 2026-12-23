/** Retailers whose own published policy supports a price-beat or price-match claim. */
export type RetailerId = 'jb' | 'tgg' | 'hn' | 'bing' | 'bcf' | 'rebel' | 'anaconda';

/** Shops used only to find a cheaper price (not price-beat targets). */
export type CompareShopId =
  | 'officeworks'
  | 'amazon'
  | 'cex'
  | 'ebay'
  | 'kogan'
  | 'bigw'
  | 'target'
  | 'mightyape'
  | 'gamesmen';

export type ShopId = RetailerId | CompareShopId;

export type OfferSource = 'live' | 'manual';

export type OfferCondition = 'new' | 'used';

export interface Offer {
  retailer: ShopId;
  title: string;
  price: number;
  url: string;
  image?: string;
  available?: boolean;
  /** New or second-hand. Missing means new (live shops and typed prices). */
  condition?: OfferCondition;
  /** CeX grade (A, B or C) for second-hand items. */
  grade?: string;
  checkedAt: string;
  source: OfferSource;
  note?: string;
}

export interface RetailerFetchResult {
  status: 'ok' | 'blocked' | 'unavailable';
  items: Offer[];
  searchUrl: string;
  reason?: string;
  /** The exact search term sent to this shop. */
  searchedFor?: string;
  /** Product titles this shop matched, in order (up to 3). */
  matched?: string[];
  /** Shop results dropped because the title did not really match the search. */
  dropped?: number;
  checkedAt: string;
}

export interface SearchResponse {
  query: string;
  checkedAt: string;
  retailers: Record<ShopId, RetailerFetchResult>;
}

export type ProductLookup =
  | { status: 'ok'; offer: Offer }
  | { status: 'blocked' | 'unavailable'; retailer?: ShopId; reason: string; searchUrl: string };
