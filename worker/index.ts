/**
 * Price Beat API worker (Cloudflare Worker).
 *
 * Live price sources (see the shop modules):
 *  - JB Hi-Fi (jb.ts)
 *  - The Good Guys (tgg.ts)
 *  - Officeworks (officeworks.ts)
 *  - Amazon AU (amazon.ts)
 *  - CeX Australia (cex.ts): second-hand grades (A, B, C) and new stock.
 *  - BCF (bcf.ts) and Rebel Sport (rebel.ts), using srg.ts
 *  - Anaconda (anaconda.ts)
 * Blocked sources (plainly reported, with a direct search link):
 *  - Harvey Norman, Bing Lee, eBay AU, Kogan, Big W, Target, Mighty Ape,
 *    The Gamesmen.
 *
 * Prices are cached in memory for a short time. Every reply includes the time
 * the price was checked. No price is ever invented.
 */
import { CACHE_TTL_MS, fetchWithTimeout, UA, type Offer, type ShopId } from './shared.js';
import { fetchJB, parseJBProduct } from './jb.js';
import { fetchTGG, parseTGGProduct } from './tgg.js';
import { fetchOfficeworks } from './officeworks.js';
import { fetchAmazon } from './amazon.js';
import { fetchCeX, parseCeXHit, queryCeX } from './cex.js';
import { fetchBCF } from './bcf.js';
import { fetchRebel } from './rebel.js';
import { fetchAnaconda } from './anaconda.js';
import { filterOffers } from './match.js';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface RetailerResult {
  status: 'ok' | 'blocked' | 'unavailable';
  items: Offer[];
  searchUrl: string;
  reason?: string;
  /** The search term sent to this shop. */
  searchedFor: string;
  /** Product titles this shop matched, in order (up to 3). */
  matched: string[];
  /** Shop results dropped because the title did not really match the search. */
  dropped?: number;
  checkedAt: string;
}

/** Shops that returned ok on the last live probe. Others are reported blocked. */
const LIVE_SHOPS: Array<'jb' | 'tgg' | 'officeworks' | 'amazon' | 'cex' | 'bcf' | 'rebel' | 'anaconda'> = [
  'jb',
  'tgg',
  'officeworks',
  'amazon',
  'cex',
  'bcf',
  'rebel',
  'anaconda',
];

const BLOCKED_REASONS: Record<string, string> = {
  hn: 'Harvey Norman blocks automated price reads (bot check). Open the search link and type the price you see.',
  bing: 'Bing Lee blocks automated price reads (HTTP 403). Open the search link and type the price you see.',
  ebay: 'eBay AU blocks automated price reads (HTTP 403). Open the search link and type the price you see.',
  kogan: 'Kogan blocks automated price reads (HTTP 403). Open the search link and type the price you see.',
  bigw: 'Big W does not answer automated price reads. Open the search link and type the price you see.',
  target: 'Target blocks automated price reads (HTTP 429). Open the search link and type the price you see.',
  mightyape: 'Mighty Ape blocks automated price reads (HTTP 403). Open the search link and type the price you see.',
  gamesmen: 'The Gamesmen does not answer automated price reads. Open the search link and type the price you see.',
};

const BLOCKED_SHOPS = Object.keys(BLOCKED_REASONS) as ShopId[];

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
    case 'officeworks':
      return `https://www.officeworks.com.au/shop/officeworks/search?q=${q}`;
    case 'amazon':
      return `https://www.amazon.com.au/s/?k=${q}`;
    case 'cex':
      return `https://au.webuy.com/search?stext=${q}`;
    case 'bcf':
      return `https://www.bcf.com.au/search?q=${q}`;
    case 'rebel':
      return `https://www.rebelsport.com.au/search?q=${q}`;
    case 'anaconda':
      return `https://www.anacondastores.com/search?q=${q}`;
    case 'ebay':
      return `https://www.ebay.com.au/sch/i.html?_nkw=${q}`;
    case 'kogan':
      return `https://www.kogan.com/au/search/?q=${q}`;
    case 'bigw':
      return `https://www.bigw.com.au/search?q=${q}`;
    case 'target':
      return `https://www.target.com.au/search?query=${q}`;
    case 'mightyape':
      return `https://www.mightyape.com.au/search?q=${q}`;
    case 'gamesmen':
      return `https://www.thegamesmen.com.au/catalogsearch/result/?q=${q}`;
    default:
      return `https://www.google.com/search?q=${q}`;
  }
}

/* ------------------------------ Handlers ------------------------------ */

function failed(retailer: string, query: string, reason: string, checkedAt: string): RetailerResult {
  return { status: 'unavailable', items: [], searchUrl: directSearchUrl(retailer, query), reason, searchedFor: query, matched: [], dropped: 0, checkedAt };
}

function blocked(retailer: string, query: string, reason: string, checkedAt: string): RetailerResult {
  return { status: 'blocked', items: [], searchUrl: directSearchUrl(retailer, query), reason, searchedFor: query, matched: [], dropped: 0, checkedAt };
}

const FETCHERS: Record<(typeof LIVE_SHOPS)[number], (query: string) => Promise<Offer[]>> = {
  jb: fetchJB,
  tgg: fetchTGG,
  officeworks: fetchOfficeworks,
  amazon: fetchAmazon,
  cex: fetchCeX,
  bcf: fetchBCF,
  rebel: fetchRebel,
  anaconda: fetchAnaconda,
};

const FAILED_TEXT: Record<(typeof LIVE_SHOPS)[number], string> = {
  jb: 'JB Hi-Fi prices could not be read right now. Open the retailer search link instead.',
  tgg: 'The Good Guys prices could not be read right now. Open the retailer search link instead.',
  officeworks: 'Officeworks prices could not be read right now. Open the retailer search link instead.',
  amazon: 'Amazon AU prices could not be read right now. Open the retailer search link instead.',
  cex: 'CeX prices could not be read right now. Open the retailer search link instead.',
  bcf: 'BCF prices could not be read right now. Open the retailer search link instead.',
  rebel: 'Rebel Sport prices could not be read right now. Open the retailer search link instead.',
  anaconda: 'Anaconda prices could not be read right now. Open the retailer search link instead.',
};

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
  const settled = await Promise.allSettled(LIVE_SHOPS.map((id) => FETCHERS[id](rawQuery)));
  const retailers: Record<string, RetailerResult> = {};
  LIVE_SHOPS.forEach((id, index) => {
    const result = settled[index];
    if (result.status === 'fulfilled') {
      // Keep only products whose title really matches the search. Shop
      // suggestions such as "Macpac" for "MacBook" are dropped here.
      const { items, dropped } = filterOffers(rawQuery, result.value);
      retailers[id] = {
        status: 'ok',
        items,
        searchUrl: directSearchUrl(id, rawQuery),
        searchedFor: rawQuery,
        matched: items.slice(0, 3).map((o) => o.title),
        dropped,
        checkedAt,
      };
    } else {
      retailers[id] = failed(id, rawQuery, FAILED_TEXT[id], checkedAt);
    }
  });
  for (const id of BLOCKED_SHOPS) {
    retailers[id] = blocked(id, rawQuery, BLOCKED_REASONS[id], checkedAt);
  }

  const body: SearchBody = { query: rawQuery, checkedAt, retailers };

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

  if (host === 'webuy.com' || host.endsWith('.webuy.com')) {
    const boxId = parsed.searchParams.get('id') ?? parsed.searchParams.get('boxId') ?? '';
    if (!boxId) {
      return json({ error: 'That CeX link is not a product page. Open the product page and copy the link again.' }, 400);
    }
    try {
      const hits = await queryCeX({ query: boxId, hitsPerPage: 5 });
      const hit = hits.find((h) => String(h.boxId ?? '') === boxId) ?? hits[0];
      const offer = hit ? parseCeXHit(hit) : null;
      if (!offer) throw new Error('No price in reply');
      const body = { status: 'ok', checkedAt, offer };
      productCache.set(raw, { expires: Date.now() + CACHE_TTL_MS, body });
      return json(body);
    } catch {
      return json({
        status: 'unavailable',
        retailer: 'cex',
        reason: 'CeX product price could not be read right now. Open the product link instead.',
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
      error:
        'That shop is not supported for link lookups. Paste a JB Hi-Fi, The Good Guys or CeX product link, or type the product name or model number.',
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
