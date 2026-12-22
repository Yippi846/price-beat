/**
 * Price Beat API worker (Cloudflare Worker, single file).
 *
 * Live price sources:
 *  - JB Hi-Fi: Shopify product search suggest JSON and product .js JSON.
 *  - The Good Guys: server-rendered search page product cards and product JSON-LD.
 * Blocked sources (plainly reported, with a direct search link):
 *  - Harvey Norman: bot challenge page.
 *  - Bing Lee: HTTP 403 bot protection.
 *
 * Prices are cached in memory for a short time. Every reply includes the time
 * the price was checked. No price is ever invented.
 */

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface Offer {
  retailer: 'jb' | 'tgg' | 'hn' | 'bing';
  title: string;
  price: number;
  url: string;
  image?: string;
  available?: boolean;
}

interface RetailerResult {
  status: 'ok' | 'blocked' | 'unavailable';
  items: Offer[];
  searchUrl: string;
  reason?: string;
  checkedAt: string;
}

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const FETCH_TIMEOUT_MS = 9000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_RESULTS = 10;

const searchCache = new Map<string, { expires: number; body: SearchBody }>();
const productCache = new Map<string, { expires: number; body: unknown }>();

interface SearchBody {
  query: string;
  checkedAt: string;
  retailers: Record<string, RetailerResult>;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
    },
  });
}

function round(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function cleanText(value: string): string {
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

function absoluteUrl(value: string | undefined, base: string): string | undefined {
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

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
}

function directSearchUrl(retailer: string, query: string): string {
  const q = encodeURIComponent(query.trim());
  switch (retailer) {
    case 'jb':
      return `https://www.jbhifi.com.au/search?query=${q}`;
    case 'tgg':
      return `https://www.thegoodguys.com.au/search?q=${q}`;
    case 'hn':
      return `https://www.harveynorman.com.au/catalogsearch/result/?q=${q}`;
    case 'bing':
      return `https://www.binglee.com.au/search?q=${q}`;
    default:
      return `https://www.google.com/search?q=${q}`;
  }
}

/* ----------------------------- JB Hi-Fi ----------------------------- */

async function fetchJB(query: string): Promise<Offer[]> {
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
    const image = absoluteUrl(featured?.url ?? (typeof p.image === 'string' ? p.image : undefined), 'https://www.jbhifi.com.au');
    offers.push({
      retailer: 'jb',
      title,
      price,
      url: `https://www.jbhifi.com.au/products/${handle}`,
      image,
      available: Boolean(p.available),
    });
    seenTitles.add(titleId);
    if (offers.length >= MAX_RESULTS) break;
  }
  return offers;
}

function parseJBProduct(data: Record<string, unknown>): Offer | null {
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
  };
}

/* --------------------------- The Good Guys --------------------------- */

function attr(tag: string, name: string): string | undefined {
  const match = tag.match(new RegExp(`${name}="([^"]*)"`));
  return match ? match[1] : undefined;
}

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
    let cleanUrl = url;
    try {
      const parsed = new URL(url);
      cleanUrl = `${parsed.origin}${parsed.pathname}`;
    } catch {
      // Keep the original URL.
    }
    if (seen.has(cleanUrl)) continue;
    const imgMatch = chunk.match(/<img[^>]*?(?:src|data-src)="([^"]+)"/);
    const image = absoluteUrl(imgMatch?.[1], 'https://www.thegoodguys.com.au');
    const outOfStock = /out of stock|sold out/i.test(chunk.slice(0, 1800));
    seen.add(cleanUrl);
    offers.push({ retailer: 'tgg', title, price, url: cleanUrl, image, available: !outOfStock });
    if (offers.length >= MAX_RESULTS) break;
  }
  return offers;
}

async function fetchTGG(query: string): Promise<Offer[]> {
  const url = `https://www.thegoodguys.com.au/search?q=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': UA, 'Accept-Language': 'en-AU,en;q=0.9' },
  });
  if (!res.ok) throw new Error(`The Good Guys returned HTTP ${res.status}`);
  const html = await res.text();
  if (html.length < 5000 || /name="robots" content="noindex/i.test(html.slice(0, 600))) {
    throw new Error('The Good Guys showed a bot check');
  }
  const offers = parseTGGSearch(html);
  if (offers.length === 0 && !/no results|0 results|did not match/i.test(html)) {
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
        let cleanUrl = pageUrl;
        try {
          const parsedUrl = new URL(pageUrl);
          cleanUrl = `${parsedUrl.origin}${parsedUrl.pathname}`;
        } catch {
          // Keep pageUrl.
        }
        return {
          retailer: 'tgg',
          title,
          price,
          url: cleanUrl,
          image: absoluteUrl(firstImage, 'https://www.thegoodguys.com.au'),
          available: availability ? /InStock/i.test(availability) : undefined,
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
      };
    }
  }
  return null;
}

/* ------------------------------ Handlers ------------------------------ */

function failed(retailer: string, query: string, reason: string, checkedAt: string): RetailerResult {
  return { status: 'unavailable', items: [], searchUrl: directSearchUrl(retailer, query), reason, checkedAt };
}

function blocked(retailer: 'hn' | 'bing', query: string, reason: string, checkedAt: string): RetailerResult {
  return { status: 'blocked', items: [], searchUrl: directSearchUrl(retailer, query), reason, checkedAt };
}

async function handleSearch(url: URL): Promise<Response> {
  const rawQuery = (url.searchParams.get('q') ?? '').trim();
  if (!rawQuery) return json({ error: 'Type a product name, model number or link first.' }, 400);
  if (rawQuery.length > 120) return json({ error: 'That search is too long. Keep it under 120 characters.' }, 400);

  const cacheKey = rawQuery.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return json(cached.body);
  }

  const checkedAt = new Date().toISOString();
  const [jbResult, tggResult] = await Promise.allSettled([fetchJB(rawQuery), fetchTGG(rawQuery)]);

  const jb: RetailerResult =
    jbResult.status === 'fulfilled'
      ? { status: 'ok', items: jbResult.value, searchUrl: directSearchUrl('jb', rawQuery), checkedAt }
      : failed('jb', rawQuery, 'JB Hi-Fi prices could not be read right now. Open the retailer search link instead.', checkedAt);

  const tgg: RetailerResult =
    tggResult.status === 'fulfilled'
      ? { status: 'ok', items: tggResult.value, searchUrl: directSearchUrl('tgg', rawQuery), checkedAt }
      : failed('tgg', rawQuery, 'The Good Guys prices could not be read right now. Open the retailer search link instead.', checkedAt);

  const body: SearchBody = {
    query: rawQuery,
    checkedAt,
    retailers: {
      jb,
      tgg,
      hn: blocked('hn', rawQuery, 'Harvey Norman blocks automated price reads (bot check). Open the retailer search link.', checkedAt),
      bing: blocked('bing', rawQuery, 'Bing Lee blocks automated price reads (HTTP 403). Open the retailer search link.', checkedAt),
    },
  };

  searchCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, body });
  if (searchCache.size > 200) {
    const oldest = searchCache.keys().next().value;
    if (oldest !== undefined) searchCache.delete(oldest);
  }
  return json(body);
}

async function handleProduct(url: URL): Promise<Response> {
  const raw = (url.searchParams.get('url') ?? '').trim();
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return json({ error: 'That link is not valid. Paste a full product link that starts with https://' }, 400);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return json({ error: 'Only web links can be checked.' }, 400);
  }

  const cached = productCache.get(raw);
  if (cached && cached.expires > Date.now()) return json(cached.body);

  const host = parsed.hostname.toLowerCase();
  const checkedAt = new Date().toISOString();

  if (host === 'jbhifi.com.au' || host.endsWith('.jbhifi.com.au')) {
    const handleMatch = parsed.pathname.match(/\/products\/([^/?#]+)/);
    if (!handleMatch) {
      return json({ error: 'That JB Hi-Fi link is not a product page. Open the product page and copy the link again.' }, 400);
    }
    try {
      const res = await fetchWithTimeout(`https://www.jbhifi.com.au/products/${handleMatch[1]}.js`, {
        headers: { Accept: 'application/json', 'User-Agent': UA },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as Record<string, unknown>;
      const offer = parseJBProduct(data);
      if (!offer) throw new Error('No price in reply');
      const body = { status: 'ok', checkedAt, offer };
      productCache.set(raw, { expires: Date.now() + CACHE_TTL_MS, body });
      return json(body);
    } catch {
      return json({
        status: 'unavailable',
        retailer: 'jb',
        reason: 'JB Hi-Fi product price could not be read right now. Open the product link instead.',
        searchUrl: raw,
        checkedAt,
      });
    }
  }

  if (host === 'thegoodguys.com.au' || host.endsWith('.thegoodguys.com.au')) {
    try {
      const res = await fetchWithTimeout(raw, {
        headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': UA, 'Accept-Language': 'en-AU,en;q=0.9' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      const offer = parseTGGProduct(html, raw);
      if (!offer) {
        return json({
          status: 'unavailable',
          retailer: 'tgg',
          reason: 'The Good Guys product page did not show a price. Open the product link instead.',
          searchUrl: raw,
          checkedAt,
        });
      }
      const body = { status: 'ok', checkedAt, offer };
      productCache.set(raw, { expires: Date.now() + CACHE_TTL_MS, body });
      return json(body);
    } catch {
      return json({
        status: 'unavailable',
        retailer: 'tgg',
        reason: 'The Good Guys product price could not be read right now. Open the product link instead.',
        searchUrl: raw,
        checkedAt,
      });
    }
  }

  if (host === 'harveynorman.com.au' || host.endsWith('.harveynorman.com.au')) {
    return json({
      status: 'blocked',
      retailer: 'hn',
      reason: 'Harvey Norman blocks automated price reads (bot check). Open the product page to see the price.',
      searchUrl: raw,
      checkedAt,
    });
  }

  if (host === 'binglee.com.au' || host.endsWith('.binglee.com.au')) {
    return json({
      status: 'blocked',
      retailer: 'bing',
      reason: 'Bing Lee blocks automated price reads (HTTP 403). Open the product page to see the price.',
      searchUrl: raw,
      checkedAt,
    });
  }

  return json(
    {
      error: 'That shop is not supported for link lookups. Paste a JB Hi-Fi or The Good Guys product link, or type the product name or model number.',
    },
    400,
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/') && request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-methods': 'GET, OPTIONS',
            'access-control-allow-headers': 'content-type',
            'access-control-max-age': '86400',
          },
        });
      }
      if (url.pathname === '/api/health') {
        return json({ ok: true, service: 'price-beat', time: new Date().toISOString() });
      }
      if (url.pathname === '/api/search') {
        if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405);
        return await handleSearch(url);
      }
      if (url.pathname === '/api/product') {
        if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405);
        return await handleProduct(url);
      }
      if (url.pathname.startsWith('/api/')) {
        return json({ error: 'Unknown API route.' }, 404);
      }
      return await env.ASSETS.fetch(request);
    } catch {
      return json({ error: 'The price service had a problem. Try again in a moment.' }, 500);
    }
  },
};
