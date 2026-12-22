/** Anaconda (anacondastores.com): server-rendered search page product cards. */
import { absoluteUrl, cleanText, fetchWithTimeout, MAX_RESULTS, round, UA, type Offer } from './shared.js';

interface AnacondaVariant {
  name?: unknown;
  variantUrl?: unknown;
  imageURL?: unknown;
  price?: { fromPrice?: unknown; toPrice?: unknown; inStock?: unknown };
}

function parseMoney(value: unknown): number {
  if (typeof value === 'number') return round(value);
  if (typeof value !== 'string') return Number.NaN;
  return round(Number(value.replace(/[^0-9.]/g, '')));
}

export function parseAnacondaSearch(html: string): Offer[] {
  const offers: Offer[] = [];
  const seen = new Set<string>();
  const parts = html.split('class="product-card item itemcontainer');
  for (let i = 1; i < parts.length && offers.length < MAX_RESULTS; i += 1) {
    const seg = parts[i].slice(0, 30000);
    let title = '';
    let url = '';
    let price = Number.NaN;
    let image: string | undefined;
    let available: boolean | undefined;

    // The selected variant holds the exact name, link and price for this card.
    const variantMatch = seg.match(/data-variantdata='([^']+)'/);
    if (variantMatch) {
      try {
        const variant = JSON.parse(variantMatch[1]) as AnacondaVariant;
        title = typeof variant.name === 'string' ? cleanText(variant.name) : '';
        url = typeof variant.variantUrl === 'string' ? variant.variantUrl : '';
        price = parseMoney(variant.price?.fromPrice ?? variant.price?.toPrice);
        if (typeof variant.imageURL === 'string') image = variant.imageURL;
        if (typeof variant.price?.inStock === 'boolean') available = variant.price.inStock;
      } catch {
        // Fall back to the page markup below.
      }
    }

    if (!title) {
      const nameMatch = seg.match(/data-product-name="([^"]+)"/) ?? seg.match(/itemprop="name"[^>]*>([^<]+)</);
      if (nameMatch) title = cleanText(nameMatch[1]);
    }
    if (!url) {
      const hrefMatch = seg.match(/href="(https:\/\/www\.anacondastores\.com\/en-au\/p\/[^"?#]+)/);
      if (hrefMatch) url = hrefMatch[1];
    }
    if (!Number.isFinite(price) || price <= 0) {
      const priceMatch = seg.match(/itemprop="price"\s+content="([0-9]+(?:\.[0-9]+)?)"/);
      if (priceMatch) price = round(Number(priceMatch[1]));
    }
    if (!title || !url.startsWith('https://') || !Number.isFinite(price) || price <= 0) continue;
    if (seen.has(url)) continue;
    seen.add(url);

    if (!image) {
      const imgMatch = seg.match(/<img[^>]*?itemprop="image"[^>]*?content="([^"]+)"/) ?? seg.match(/<img[^>]*?src="(https:[^"]+)"/);
      image = imgMatch ? imgMatch[1].replace(/&amp;/g, '&') : undefined;
    }
    offers.push({
      retailer: 'anaconda',
      title,
      price,
      url,
      image: absoluteUrl(image, 'https://www.anacondastores.com'),
      available,
      condition: 'new',
    });
  }
  return offers;
}

export async function fetchAnaconda(query: string): Promise<Offer[]> {
  const url = `https://www.anacondastores.com/search?q=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': UA, 'Accept-Language': 'en-AU,en;q=0.9' },
  });
  if (!res.ok) throw new Error(`Anaconda returned HTTP ${res.status}`);
  const html = await res.text();
  if (html.length < 5000 || /just a moment|attention required|access denied/i.test(html.slice(0, 3000))) {
    throw new Error('Anaconda showed a bot check');
  }
  const offers = parseAnacondaSearch(html);
  if (offers.length === 0 && !/no results|did not match|0 results|we couldn't find/i.test(html)) {
    throw new Error('Anaconda search page layout could not be read');
  }
  return offers;
}
