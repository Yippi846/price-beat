export type RetailerId = 'jb' | 'tgg' | 'hn' | 'bing';

export type OfferSource = 'live' | 'manual';

export interface Offer {
  retailer: RetailerId;
  title: string;
  price: number;
  url: string;
  image?: string;
  available?: boolean;
  checkedAt: string;
  source: OfferSource;
  note?: string;
}

export interface RetailerFetchResult {
  status: 'ok' | 'blocked' | 'unavailable';
  items: Offer[];
  searchUrl: string;
  reason?: string;
  checkedAt: string;
}

export interface SearchResponse {
  query: string;
  checkedAt: string;
  retailers: Record<RetailerId, RetailerFetchResult>;
}

export type ProductLookup =
  | { status: 'ok'; offer: Offer }
  | { status: 'blocked' | 'unavailable'; retailer?: RetailerId; reason: string; searchUrl: string };
