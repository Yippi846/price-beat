/** Officeworks: server-rendered search page product cards. */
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

export function parseOfficeworksSearch(html: string): Offer[] {
  const offers: Offer[] = [];
  const seen = new Set<string>();
  const parts = html.split('data-testid="product-card"');
  for (let i = 1; i < parts.length && offers.length < MAX_RESULTS; i += 1) {
    const seg = parts[i].slice(0, 9000);
    const heading = seg.match(/<h5[^>]*>([\s\S]*?)<\/h5>/);
    if (!heading) continue;
    const hrefMatch = heading[1].match(/href="([^"]+)"/);
    const titleMatch = heading[1].match(/<a[^>]*>([^<]+)<\/a>/);
    const priceMatch = seg.match(/>\s*\$([0-9][0-9,]*\.[0-9]{2})\s*</);
    if (!hrefMatch || !titleMatch || !priceMatch) continue;
    const title = cleanText(titleMatch[1]);
    const price = round(Number(priceMatch[1].replace(/,/g, '')));
    if (!title || !Number.isFinite(price) || price <= 0) continue;
    const url = absoluteUrl(hrefMatch[1], 'https://www.officeworks.com.au');
    if (!url) continue;
    const cleanUrl = trimQuery(url);
    if (seen.has(cleanUrl)) continue;
    const imgMatch = seg.match(/<img[^>]*src="([^"]+)"/);
    const state = attr(seg, 'data-tile-state');
    const available = state ? /ADD_TO_CART|IN_STOCK|COLLECT/i.test(state) : undefined;
    seen.add(cleanUrl);
    offers.push({
      retailer: 'officeworks',
      title,
      price,
      url: cleanUrl,
      image: absoluteUrl(imgMatch?.[1], 'https://www.officeworks.com.au'),
      available,
      condition: 'new',
    });
  }
  return offers;
}

export async function fetchOfficeworks(query: string): Promise<Offer[]> {
  const url = `https://www.officeworks.com.au/shop/officeworks/search?q=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': UA, 'Accept-Language': 'en-AU,en;q=0.9' },
  });
  if (!res.ok) throw new Error(`Officeworks returned HTTP ${res.status}`);
  const html = await res.text();
  if (html.length < 5000) throw new Error('Officeworks showed a bot check');
  const offers = parseOfficeworksSearch(html);
  if (offers.length === 0 && !/no results|couldn't find|did not match|sorry/i.test(html)) {
    throw new Error('Officeworks page layout could not be read');
  }
  return offers;
}
