import { slugify } from './slugify.mjs';

const IMPORTANT_PATH =
  /^\/(el|en)?\/?(about|contact|pricing|services|shop|products?|blog|faq|help|login|cart|privacy|terms)?\/?$/i;

/**
 * Higher = crawl sooner.
 * @param {string} url
 * @param {{ fromNav?: boolean }} [meta]
 */
export function linkScore(url, meta = {}) {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+/g, '/') || '/';
    const depth = path.split('/').filter(Boolean).length;
    let score = 100 - depth * 8;

    if (meta.fromNav) score += 40;
    if (path === '/' || /^\/(el|en)\/?$/i.test(path)) score += 50;
    if (IMPORTANT_PATH.test(path)) score += 25;
    if (u.search) score -= 30;
    if (/\/(cart|checkout|account|wp-admin|feed|tag|author)\b/i.test(path)) score -= 40;
    if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i.test(path)) score -= 20;
    if (/\.(pdf|zip|jpg|png|gif|svg|css|js)$/i.test(path)) score -= 100;
    return score;
  } catch {
    return -999;
  }
}

// Change how a page is listed or tracked, not what it is. Left in, a shop's
// filters multiply into an endless number of "pages".
const IGNORED_PARAMS =
  /^(utm_.+|fbclid|gclid|orderby|order|sort|per_page|shop_view|min_price|max_price|rating_filter|filtering|filter_.+|per_row|loop|column|stock_status|query_type_.+|replytocom)$/i;
// Following these would do something: change a cart, a list or a session.
const ACTION_PARAMS = /^(add-to-cart|remove_item|undo_item|add_to_wishlist|remove_from_wishlist|add-to-compare|add_to_compare)$/i;
const ACTION_PATH = /\/(logout|log-out|signout|sign-out|customer-logout)(\/|$)/i;
const MAX_QUERY_VARIANTS = 100;
const MAX_DEPTH = 15;

/**
 * @param {string} url
 * @param {string} origin
 * @returns {string|null}
 */
export function normalizeSameOrigin(url, origin) {
  try {
    const u = new URL(url);
    if (u.origin !== origin) return null;
    if (u.pathname.includes('/_next')) return null;
    if (u.pathname.includes('/api/')) return null;
    if (/\.(pdf|zip|jpg|jpeg|png|gif|svg|webp|css|js|map|woff2?)$/i.test(u.pathname)) return null;
    // `?action=` is how WordPress and most carts trigger something from a link.
    if (ACTION_PATH.test(u.pathname) || u.searchParams.has('action')) return null;
    if (u.pathname.split('/').length > MAX_DEPTH) return null;
    const names = [...u.searchParams.keys()];
    if (names.some((n) => ACTION_PARAMS.test(n))) return null;
    // /compare/?product_id=1 adds that product to the visitor's list.
    if (names.length && /\/(compare|wishlist)\/?$/i.test(u.pathname)) return null;
    const ignored = names.filter((n) => IGNORED_PARAMS.test(n));
    for (const name of ignored) u.searchParams.delete(name);
    u.hash = '';
    return u.href;
  } catch {
    return null;
  }
}

/** Identity of a URL for de-duplication: `/shop` and `/shop/` are one page. */
export function urlKey(url) {
  const u = new URL(url);
  u.hash = '';
  u.pathname = u.pathname.replace(/\/+$/, '') || '/';
  return u.href;
}

/**
 * @param {import('playwright').Page} page
 * @param {string} origin
 * @returns {Promise<Array<{ url: string, fromNav: boolean }>>}
 */
export async function collectLinks(page, origin) {
  return page.evaluate((originArg) => {
    /** @type {Array<{ url: string, fromNav: boolean }>} */
    const out = [];
    const seen = new Set();
    for (const a of document.querySelectorAll('a[href]')) {
      try {
        const u = new URL(a.getAttribute('href') || '', location.href);
        if (u.origin !== originArg) continue;
        if (u.pathname.includes('/_next')) continue;
        if (u.hash && u.pathname === location.pathname && !u.search) continue;
        u.hash = '';
        const href = u.toString();
        if (seen.has(href)) continue;
        seen.add(href);
        const inNav = Boolean(a.closest('nav, header, [role="navigation"], .menu, .main-nav'));
        out.push({ url: href, fromNav: inNav });
      } catch {
        // skip
      }
    }
    return out;
  }, origin);
}

/**
 * Pull loc URLs from a sitemap (or sitemap index) XML string.
 * @param {string} xml
 * @param {string} origin
 * @returns {string[]}
 */
export function parseSitemapUrls(xml, origin) {
  const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].trim());
  /** @type {string[]} */
  const out = [];
  for (const loc of locs) {
    const n = normalizeSameOrigin(loc, origin);
    if (n) out.push(n);
  }
  return out;
}

/**
 * Every page URL in the site's sitemap, following sitemap indexes all the way.
 * @param {string} startUrl
 * @param {{ headers?: Record<string, string> }} [opts]
 */
export async function fetchSitemapSeeds(startUrl, opts = {}) {
  const origin = new URL(startUrl).origin;
  const read = async (/** @type {string} */ url) => {
    try {
      const res = await fetch(url, {
        headers: opts.headers || {},
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      return res.ok ? await res.text() : '';
    } catch {
      return '';
    }
  };

  for (const name of ['sitemap.xml', 'sitemap_index.xml', 'wp-sitemap.xml']) {
    const files = [`${origin}/${name}`];
    const visited = new Set();
    const found = new Set();
    // The bound only guards against a sitemap that generates itself forever.
    while (files.length && visited.size < 2000) {
      const file = /** @type {string} */ (files.shift());
      if (visited.has(file)) continue;
      visited.add(file);
      const xml = await read(file);
      if (/<sitemapindex/i.test(xml)) {
        files.push(...[...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]));
      } else {
        for (const url of parseSitemapUrls(xml, origin)) found.add(url);
      }
    }
    if (found.size) return [...found];
  }
  return [];
}

/**
 * @param {string} startUrl
 * @param {{ maxPages?: number, seeds?: string[], smart?: boolean }} [opts]
 */
export function createCrawlQueue(startUrl, opts = {}) {
  const origin = new URL(startUrl).origin;
  const maxPages = opts.maxPages ?? 25;
  const smart = opts.smart !== false;
  const seen = new Set();
  /** @type {Map<string, number>} */
  const variants = new Map();
  /** @type {Array<{ url: string, score: number }>} */
  const queue = [];

  const push = (url, scoreBoost = 0) => {
    const n = normalizeSameOrigin(url, origin);
    if (!n || seen.has(urlKey(n))) return false;
    const { pathname, search } = new URL(n);
    if (search) {
      const count = (variants.get(pathname) || 0) + 1;
      if (count > MAX_QUERY_VARIANTS) return false;
      variants.set(pathname, count);
    }
    seen.add(urlKey(n));
    const score = linkScore(n) + scoreBoost;
    queue.push({ url: n, score });
    if (smart) queue.sort((a, b) => b.score - a.score);
    return true;
  };

  push(startUrl, 1000);
  for (const s of opts.seeds || []) push(s, 200);

  return {
    origin,
    maxPages,
    seen,
    queue,
    /** @returns {string|undefined} */
    /** Put back URLs that were still waiting when a run stopped. */
    restore(items) {
      for (const item of items) {
        if (push(item.url)) {
          const queued = queue.find((q) => q.url === item.url);
          if (queued) queued.score = item.score;
        }
      }
      if (smart) queue.sort((a, b) => b.score - a.score);
    },
    /** @returns {Array<{ url: string, score: number }>} */
    pending() {
      return queue.map((item) => ({ ...item }));
    },
    next() {
      const item = queue.shift();
      return item?.url;
    },
    /**
     * @param {Array<string|{ url: string, fromNav?: boolean }>} links
     */
    enqueueLinks(links) {
      for (const link of links) {
        if (seen.size >= maxPages * 4) break;
        if (typeof link === 'string') push(link);
        else push(link.url, link.fromNav ? 40 : 0);
      }
    },
    slugify,
  };
}

/**
 * @param {number} ms
 */
export function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
