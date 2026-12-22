/** JB Hi-Fi: Shopify product search suggest JSON and product .js JSON. */
import { absoluteUrl, cleanText, fetchWithTimeout, MAX_RESULTS, round, UA, type Offer } from './shared.js';

export async function fetchJB(query: string): Promise<Offer[]> {
  const url =
    `https://www.jbhifi.com.au/search/suggest.json?q=${encodeURIComponent(query)}` +
    '&resources%5Btype%5D=product&resources%5Blimit%5D=10';
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'application/json', 'User-Agent': UA, 'Accept-Language': 'en-AU,en;q=0.9' },
  });
  if (!res.ok) throw new Error(`JB Hi-Fi returned HTTP ${res.status}`);
  const data = (await res.json()) as {
    resources?: { results?: { products?: Array<Record<string, unknown>> } };
  };
  const products = data.resources?.results?.products;
  if (!Array.isArray(products)) throw new Error('JB Hi-Fi gave an unexpected reply');
  const offers: Offer[] = [];
  const seenTitles = new Set<string>();
  for (const p of products) {
    const title = cleanText(String(p.title ?? ''));
    const price = round(Number(p.price));
    const handle = typeof p.handle === 'string' ? p.handle : '';
    if (!title || !handle || !Number.isFinite(price) || price <= 0) continue;
    const titleId = title.toLowerCase();
    if (seenTitles.has(titleId)) continue;
    const featured = p.featured_image as { url?: string } | undefined;
    const image = absoluteUrl(
      featured?.url ?? (typeof p.image === 'string' ? p.image : undefined),
      'https://www.jbhifi.com.au',
    );
    offers.push({
      retailer: 'jb',
      title,
      price,
      url: `https://www.jbhifi.com.au/products/${handle}`,
      image,
      available: Boolean(p.available),
      condition: 'new',
    });
    seenTitles.add(titleId);
    if (offers.length >= MAX_RESULTS) break;
  }
  return offers;
}

export function parseJBProduct(data: Record<string, unknown>): Offer | null {
  const title = cleanText(String(data.title ?? ''));
  const rawPrice = Number(data.price);
  // Shopify product .js returns the price in cents (for example 31800 = $318.00).
  const price = round(rawPrice / 100);
  const handle = typeof data.handle === 'string' ? data.handle : '';
  if (!title || !Number.isFinite(price) || price <= 0) return null;
  const featured = data.featured_image as { url?: string } | string | undefined;
  const image =
    typeof featured === 'string'
      ? absoluteUrl(featured, 'https://www.jbhifi.com.au')
      : absoluteUrl(featured?.url, 'https://www.jbhifi.com.au');
  return {
    retailer: 'jb',
    title,
    price,
    url: `https://www.jbhifi.com.au/products/${handle}`,
    image,
    available: Boolean(data.available),
    condition: 'new',
  };
}
