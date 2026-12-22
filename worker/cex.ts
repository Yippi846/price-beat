/** CeX Australia (au.webuy.com): public CeX search index. Used grades and new stock. */
import { absoluteUrl, cleanText, fetchWithTimeout, MAX_RESULTS, round, UA, type Offer } from './shared.js';

export interface CeXHit {
  boxId?: unknown;
  boxName?: unknown;
  sellPrice?: unknown;
  new?: unknown;
  scId?: unknown;
  inStockOnline?: unknown;
  inStockStore?: unknown;
  imageUrls?: unknown;
}

export function parseCeXHit(hit: CeXHit): Offer | null {
  const name = cleanText(String(hit.boxName ?? ''));
  const boxId = typeof hit.boxId === 'string' ? hit.boxId.trim() : '';
  const price = round(Number(hit.sellPrice));
  if (!name || !boxId || !Number.isFinite(price) || price <= 0) return null;
  const isNew = Number(hit.new) === 1;
  let title = name;
  let grade: string | undefined;
  if (!isNew) {
    // CeX puts the second-hand grade at the end of the name, for example ", B".
    const match = name.match(/,\s*([ABC])\s*$/);
    if (match) {
      grade = match[1];
      title = name.slice(0, match.index).trim();
    }
  }
  const images = hit.imageUrls && typeof hit.imageUrls === 'object' ? (hit.imageUrls as Record<string, unknown>) : {};
  const image = absoluteUrl(
    typeof images.large === 'string' ? images.large : typeof images.medium === 'string' ? images.medium : undefined,
    'https://au.webuy.com',
  );
  const scId = typeof hit.scId === 'string' || typeof hit.scId === 'number' ? String(hit.scId) : '';
  const url = `https://au.webuy.com/product-detail/?id=${encodeURIComponent(boxId)}${scId ? `&scId=${encodeURIComponent(scId)}` : ''}`;
  return {
    retailer: 'cex',
    title,
    price,
    url,
    image,
    available: Number(hit.inStockOnline) === 1 || Number(hit.inStockStore) === 1,
    condition: isNew ? 'new' : 'used',
    ...(grade ? { grade } : {}),
  };
}

export async function queryCeX(body: Record<string, unknown>): Promise<CeXHit[]> {
  const res = await fetchWithTimeout('https://search.webuy.io/1/indexes/prod_cex_au/query', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'content-type': 'application/json',
      Origin: 'https://au.webuy.com',
      Referer: 'https://au.webuy.com/',
      'User-Agent': UA,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`CeX returned HTTP ${res.status}`);
  const data = (await res.json()) as { hits?: CeXHit[] };
  if (!Array.isArray(data.hits)) throw new Error('CeX gave an unexpected reply');
  return data.hits;
}

export async function fetchCeX(query: string): Promise<Offer[]> {
  const hits = await queryCeX({ query, hitsPerPage: 20 });
  const offers: Offer[] = [];
  const seen = new Set<string>();
  for (const hit of hits) {
    if (Number((hit as { boxDeleted?: unknown }).boxDeleted) === 1) continue;
    const offer = parseCeXHit(hit);
    if (!offer) continue;
    const key = `${offer.url}|${offer.grade ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    offers.push(offer);
    if (offers.length >= MAX_RESULTS) break;
  }
  return offers;
}
