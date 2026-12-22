/** Amazon AU: server-rendered search result cards. */
import { absoluteUrl, cleanText, fetchWithTimeout, MAX_RESULTS, round, UA, type Offer } from './shared.js';

export function parseAmazonSearch(html: string): Offer[] {
  const offers: Offer[] = [];
  const seen = new Set<string>();
  const parts = html.split('data-component-type="s-search-result"');
  for (let i = 1; i < parts.length && offers.length < MAX_RESULTS; i += 1) {
    const head = parts[i - 1].slice(-900);
    const asinMatches = [...head.matchAll(/data-asin="([A-Z0-9]{10})"/g)];
    const asin = asinMatches.length ? asinMatches[asinMatches.length - 1][1] : '';
    if (!asin || seen.has(asin)) continue;
    const seg = parts[i].slice(0, 30000);
    const priceMatch = seg.match(/class="a-price(?:\s[^"]*)?"[^>]*>\s*<span class="a-offscreen">\$([0-9][0-9,]*\.[0-9]{2})<\/span>/);
    if (!priceMatch) continue;
    const price = round(Number(priceMatch[1].replace(/,/g, '')));
    if (!Number.isFinite(price) || price <= 0) continue;
    const titleLabel = seg.match(/<h2[^>]*aria-label="([^"]+)"/);
    let title = titleLabel ? cleanText(titleLabel[1]) : '';
    if (!title) {
      const heading = seg.match(/<h2[^>]*>[\s\S]{0,800}?<span[^>]*>([^<]{3,300})<\/span>/);
      title = heading ? cleanText(heading[1]) : '';
    }
    if (!title) continue;
    const imgMatch = seg.match(/<img[^>]*class="s-image"[^>]*src="([^"]+)"/);
    seen.add(asin);
    offers.push({
      retailer: 'amazon',
      title,
      price,
      url: `https://www.amazon.com.au/dp/${asin}`,
      image: absoluteUrl(imgMatch?.[1], 'https://www.amazon.com.au'),
      available: !/currently unavailable|out of stock/i.test(seg.slice(0, 2500)),
      condition: 'new',
    });
  }
  return offers;
}

export async function fetchAmazon(query: string): Promise<Offer[]> {
  const url = `https://www.amazon.com.au/s?k=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'User-Agent': UA,
      'Accept-Language': 'en-AU,en;q=0.9',
      'Accept-Encoding': 'identity',
    },
  });
  if (!res.ok) throw new Error(`Amazon AU returned HTTP ${res.status}`);
  const html = await res.text();
  if (/id="captchacharacters"|Type the characters you see|Robot Check/i.test(html.slice(0, 6000))) {
    throw new Error('Amazon AU showed a bot check');
  }
  const offers = parseAmazonSearch(html);
  if (offers.length === 0 && !/did not match any products|no results for/i.test(html)) {
    throw new Error('Amazon AU page layout could not be read');
  }
  return offers;
}
