/** Shared parser for Super Retail Group shops (BCF and Rebel Sport) search pages. */
import { absoluteUrl, attr, cleanText, fetchWithTimeout, MAX_RESULTS, round, UA, type Offer, type ShopId } from './shared.js';

interface GtmItem {
  item_name?: unknown;
  price?: unknown;
  item_id?: unknown;
  item_brand?: unknown;
}

function gtmItem(seg: string): GtmItem | null {
  const raw = attr(seg, 'data-gtm');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as { ecommerce?: { items?: GtmItem[] } };
    const items = parsed.ecommerce?.items;
    return Array.isArray(items) && items.length ? items[0] : null;
  } catch {
    return null;
  }
}

/**
 * Parse product tiles from a Salesforce Commerce Cloud search page.
 * Each tile carries a data-gtm JSON payload with the product name and price,
 * plus a product link in the name anchor.
 */
export function parseSrgSearch(html: string, base: string, retailer: ShopId): Offer[] {
  const offers: Offer[] = [];
  const seen = new Set<string>();
  const parts = html.split('class="product-tile gtm-product-click"');
  for (let i = 1; i < parts.length && offers.length < MAX_RESULTS; i += 1) {
    const seg = parts[i].slice(0, 12000);
    const item = gtmItem(seg);
    let title = item && typeof item.item_name === 'string' ? cleanText(item.item_name) : '';
    let price = item ? round(Number(item.price)) : Number.NaN;

    if (!title) {
      const nameMatch = seg.match(/class="name-link"[^>]*title="(?:Go to Product:\s*)?([^"]+)"/);
      if (nameMatch) title = cleanText(nameMatch[1]);
    }
    if (!Number.isFinite(price) || price <= 0) {
      const priceMatch = seg.match(/class="product-sales-price"[^>]*>\s*\$([0-9][0-9,]*\.[0-9]{2})/);
      if (priceMatch) price = round(Number(priceMatch[1].replace(/,/g, '')));
    }
    const hrefMatch = seg.match(/href="([^"]*\/p\/[^"?#]+)/);
    if (!title || !hrefMatch || !Number.isFinite(price) || price <= 0) continue;
    const url = absoluteUrl(hrefMatch[1].replace(/&amp;/g, '&'), base);
    if (!url) continue;
    const cleanUrl = url.split('?')[0];
    if (seen.has(cleanUrl)) continue;
    seen.add(cleanUrl);
    const imgMatch = seg.match(/data-image="([^"]+)"/) ?? seg.match(/<img[^>]*src="([^"]+)"/);
    const imgRaw = imgMatch ? imgMatch[1].replace(/&amp;/g, '&') : undefined;
    offers.push({
      retailer,
      title,
      price,
      url: cleanUrl,
      image: absoluteUrl(imgRaw, base),
      available: true,
      condition: 'new',
    });
  }
  return offers;
}

export async function fetchSrgSearch(site: { base: string; retailer: ShopId }, query: string): Promise<Offer[]> {
  const url = `${site.base}/search?q=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': UA, 'Accept-Language': 'en-AU,en;q=0.9' },
  });
  if (!res.ok) throw new Error(`${site.retailer} returned HTTP ${res.status}`);
  const html = await res.text();
  if (html.length < 5000 || /just a moment|attention required|access denied/i.test(html.slice(0, 3000))) {
    throw new Error('The shop showed a bot check');
  }
  const offers = parseSrgSearch(html, site.base, site.retailer);
  if (offers.length === 0 && !/no results|did not match|0 results|we couldn't find/i.test(html)) {
    throw new Error('Search page layout could not be read');
  }
  return offers;
}
