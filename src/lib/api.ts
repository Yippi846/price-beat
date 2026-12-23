import { isNativePlatform } from './native';
import { directSearchUrl, SHOP_IDS } from './policies';
import type { Offer, ProductLookup, RetailerFetchResult, ShopId, SearchResponse } from './types';

/** The Android and iPhone apps run from a local web server, so API calls go to the deployed site. */
const API_BASE = isNativePlatform() ? 'https://price-beat-2kgo6h.freebuff.site' : '';

interface RawRetailerResult {
  status: 'ok' | 'blocked' | 'unavailable';
  items?: Array<Omit<Offer, 'source' | 'checkedAt'>>;
  searchUrl?: string;
  reason?: string;
  searchedFor?: string;
  matched?: string[];
  dropped?: number;
}

interface RawSearchResponse {
  query: string;
  checkedAt: string;
  retailers: Partial<Record<ShopId, RawRetailerResult>>;
}

function errorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string') {
    return (data as { error: string }).error;
  }
  return fallback;
}

export function isUrlLike(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

export async function searchPrices(query: string): Promise<SearchResponse> {
  const res = await fetch(`${API_BASE}/api/search?q=${encodeURIComponent(query.trim())}`);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Not JSON. Handled below.
  }
  if (!res.ok) {
    throw new Error(errorMessage(data, `Price lookup failed (${res.status}). Try again.`));
  }
  const raw = data as RawSearchResponse;
  const checkedAt = raw.checkedAt || new Date().toISOString();
  const retailers = {} as Record<ShopId, RetailerFetchResult>;

  for (const id of SHOP_IDS) {
    const source = raw.retailers?.[id];
    if (!source) {
      retailers[id] = {
        status: 'unavailable',
        items: [],
        searchUrl: directSearchUrl(id, query),
        reason: 'No price source was available for this retailer.',
        checkedAt,
      };
      continue;
    }
    retailers[id] = {
      status: source.status,
      items: (source.items ?? []).map((item) => ({
        ...item,
        retailer: item.retailer ?? id,
        checkedAt,
        source: 'live' as const,
      })),
      searchUrl: source.searchUrl || directSearchUrl(id, query),
      reason: source.reason,
      searchedFor: source.searchedFor || query,
      matched: Array.isArray(source.matched) ? source.matched : [],
      dropped: typeof source.dropped === 'number' ? source.dropped : 0,
      checkedAt,
    };
  }

  return { query: raw.query || query, checkedAt, retailers };
}

export async function lookupProduct(url: string): Promise<ProductLookup> {
  const res = await fetch(`${API_BASE}/api/product?url=${encodeURIComponent(url.trim())}`);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Not JSON. Handled below.
  }
  if (!res.ok) {
    throw new Error(errorMessage(data, `Product lookup failed (${res.status}).`));
  }
  const payload = data as {
    status: ProductLookup['status'];
    offer?: Omit<Offer, 'source' | 'checkedAt'>;
    retailer?: ShopId;
    reason?: string;
    searchUrl?: string;
    checkedAt?: string;
  };
  if (payload.status === 'ok' && payload.offer) {
    return {
      status: 'ok',
      offer: {
        ...payload.offer,
        checkedAt: payload.checkedAt || new Date().toISOString(),
        source: 'live',
      },
    };
  }
  if (payload.status === 'blocked' || payload.status === 'unavailable') {
    return {
      status: payload.status,
      retailer: payload.retailer,
      reason: payload.reason || 'This retailer could not be read.',
      searchUrl: payload.searchUrl || url,
    };
  }
  throw new Error('Unexpected reply from the price service.');
}
