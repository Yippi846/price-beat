/** Shared types and helpers for the Price Beat worker modules. */

export type ShopId =
  | 'jb'
  | 'tgg'
  | 'hn'
  | 'bing'
  | 'officeworks'
  | 'amazon'
  | 'cex'
  | 'bcf'
  | 'rebel'
  | 'anaconda'
  | 'ebay'
  | 'kogan'
  | 'bigw'
  | 'target'
  | 'mightyape'
  | 'gamesmen';

export type OfferSource = 'live' | 'manual';

export interface Offer {
  retailer: ShopId;
  title: string;
  price: number;
  url: string;
  image?: string;
  available?: boolean;
  condition?: 'new' | 'used';
  grade?: string;
  checkedAt?: string;
  source?: OfferSource;
  note?: string;
}

export const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
export const FETCH_TIMEOUT_MS = 9000;
export const CACHE_TTL_MS = 10 * 60 * 1000;
export const MAX_RESULTS = 10;

export function round(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function cleanText(value: string): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/\s+/g, ' ')
    .trim();
}

export function absoluteUrl(value: string | undefined, base: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  try {
    return new URL(trimmed, base).toString();
  } catch {
    return undefined;
  }
}

export async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
}

export function attr(tag: string, name: string): string | undefined {
  const match = tag.match(new RegExp(`${name}="([^"]*)"`));
  return match ? match[1] : undefined;
}

export function trimQuery(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return url;
  }
}
