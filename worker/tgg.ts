/** The Good Guys: server-rendered search cards and product JSON-LD. */
import {
  absoluteUrl,
  attr,
  cleanText,
  fetchWithTimeout,
  MAX_RESULTS,
  round,
  trimQuery,
  UA,
  type Offer,
} from './shared.js';

export function parseTGGSearch(html: string): Offer[] {
  const offers: Offer[] = [];
  const seen = new Set<string>();
  const cardPattern = /<article[^>]*data-testid="product-card"[^>]*>/g;
  let match: RegExpExecArray | null;
  while ((match = cardPattern.exec(html)) !== null) {
    const tag = match[0];
    const title = cleanText(attr(tag, 'data-cnstrc-item-name') ?? '');
    const price = round(Number(attr(tag, 'data-cnstrc-item-price')));
    if (!title || !Number.isFinite(price) || price <= 0) continue;
    const cardStart = match.index + tag.length;
    const nextCard = html.indexOf('<article', cardStart);
    const cardEnd = nextCard === -1 ? html.length : Math.min(nextCard, cardStart + 30000);
    const chunk = html.slice(cardStart, cardEnd);
    const hrefMatch = chunk.match(/<a[^>]*href="([^"]+)"/);
    const href = hrefMatch ? hrefMatch[1] : '';
    if (!href || href.startsWith('#')) continue;
    const url = absoluteUrl(href, 'https://www.thegoodguys.com.au');
    if (!url) continue;
    const cleanUrl = trimQuery(url);
    if (seen.has(cleanUrl)) continue;
    const imgMatch = chunk.match(/<img[^>]*?(?:src|data-src)="([^"]+)"/);
    const image = absoluteUrl(imgMatch?.[1], 'https://www.thegoodguys.com.au');
    const outOfStock = /out of stock|sold out/i.test(chunk.slice(0, 1800));
    seen.add(cleanUrl);
    offers.push({ retailer: 'tgg', title, price, url: cleanUrl, image, available: !outOfStock, condition: 'new' });
    if (offers.length >= MAX_RESULTS) break;
  }
  return offers;
}

export async function fetchTGG(query: string): Promise<Offer[]> {
  const url = `https://www.thegoodguys.com.au/search?q=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': UA, 'Accept-Language': 'en-AU,en;q=0.9' },
  });
  if (!res.ok) throw new Error(`The Good Guys returned HTTP ${res.status}`);
  const html = await res.text();
  if (html.length < 5000 || /name="robots" content="noindex/i.test(html.slice(0, 600))) {
    throw new Error('The Good Guys showed a bot check');
  }
  const parsed = parseTGGSearch(html);
  // The Good Guys shows unrelated fallback products when nothing matches.
  // Keep only cards that share a word with the search.
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !['the', 'and', 'for', 'with', 'inch'].includes(w));
  const offers = parsed.filter((o) => {
    const titleWords = o.title.toLowerCase().split(/[^a-z0-9]+/);
    return words.some((w) => titleWords.includes(w));
  });
  if (offers.length === 0 && parsed.length === 0 && !/no results|0 results|did not match/i.test(html)) {
    throw new Error('The Good Guys page layout could not be read');
  }
  return offers;
}

function findProductNode(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findProductNode(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof value !== 'object') return null;
  const node = value as Record<string, unknown>;
  const type = node['@type'];
  const isProduct = type === 'Product' || (Array.isArray(type) && type.includes('Product'));
  if (isProduct) return node;
  if (Array.isArray(node['@graph'])) return findProductNode(node['@graph']);
  return null;
}

export function parseTGGProduct(html: string, pageUrl: string): Offer | null {
  const scriptPattern = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptPattern.exec(html)) !== null) {
    try {
      const parsed: unknown = JSON.parse(match[1].trim());
      const node = findProductNode(parsed);
      if (!node) continue;
      const title = cleanText(String(node.name ?? ''));
      const offersRaw = node.offers;
      const offersList = Array.isArray(offersRaw) ? offersRaw : offersRaw ? [offersRaw] : [];
      for (const entry of offersList) {
        const offer = entry as Record<string, unknown>;
        const price = round(Number(offer.price ?? offer.lowPrice));
        if (!title || !Number.isFinite(price) || price <= 0) continue;
        const availability = String(offer.availability ?? '');
        const images = node.image;
        const firstImage = Array.isArray(images)
          ? typeof images[0] === 'string'
            ? images[0]
            : (images[0] as { url?: string } | undefined)?.url
          : typeof images === 'string'
            ? images
            : undefined;
        return {
          retailer: 'tgg',
          title,
          price,
          url: trimQuery(pageUrl),
          image: absoluteUrl(firstImage, 'https://www.thegoodguys.com.au'),
          available: availability ? /InStock/i.test(availability) : undefined,
          condition: 'new',
        };
      }
    } catch {
      // Skip bad JSON-LD blocks.
    }
  }
  const priceAttr = html.match(/data-cnstrc-item-price="([^"]+)"/);
  const nameAttr = html.match(/data-cnstrc-item-name="([^"]+)"/);
  if (priceAttr && nameAttr) {
    const price = round(Number(priceAttr[1]));
    if (Number.isFinite(price) && price > 0) {
      return {
        retailer: 'tgg',
        title: cleanText(nameAttr[1]),
        price,
        url: pageUrl,
        available: true,
        condition: 'new',
      };
    }
  }
  return null;
}
