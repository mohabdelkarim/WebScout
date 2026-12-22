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
 * @param {string} startUrl
 * @param {{ headers?: Record<string, string> }} [opts]
 */
export async function fetchSitemapSeeds(startUrl, opts = {}) {
  const origin = new URL(startUrl).origin;
  const candidates = [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/wp-sitemap.xml`];
  /** @type {string[]} */
  const seeds = [];
  for (const sm of candidates) {
    try {
      const res = await fetch(sm, {
        headers: opts.headers || {},
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;
      const xml = await res.text();
      if (!xml.includes('<loc')) continue;
      // sitemap index → fetch first few child sitemaps
      if (/<sitemapindex/i.test(xml)) {
        const children = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)]
          .map((m) => m[1].trim())
          .slice(0, 5);
        for (const child of children) {
          try {
            const r2 = await fetch(child, { headers: opts.headers || {}, redirect: 'follow', signal: AbortSignal.timeout(15000) });
            if (!r2.ok) continue;
            seeds.push(...parseSitemapUrls(await r2.text(), origin));
          } catch {
            // skip child
          }
        }
      } else {
        seeds.push(...parseSitemapUrls(xml, origin));
      }
      if (seeds.length) break;
    } catch {
      // try next
    }
  }
  return [...new Set(seeds)];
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
  /** @type {Array<{ url: string, score: number }>} */
  const queue = [];

  const push = (url, scoreBoost = 0) => {
    const n = normalizeSameOrigin(url, origin);
    if (!n || seen.has(urlKey(n))) return false;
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
