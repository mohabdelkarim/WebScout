import { slugify } from './slugify.mjs';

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
    u.hash = '';
    let p = u.pathname.replace(/\/$/, '') || '/';
    return `${origin}${p}${u.search}`;
  } catch {
    return null;
  }
}

/**
 * @param {import('playwright').Page} page
 * @param {string} origin
 * @returns {Promise<string[]>}
 */
export async function collectLinks(page, origin) {
  return page.evaluate((originArg) => {
    const out = new Set();
    for (const a of document.querySelectorAll('a[href]')) {
      try {
        const u = new URL(a.getAttribute('href'), location.href);
        if (u.origin !== originArg) continue;
        if (u.pathname.includes('/_next')) continue;
        if (u.hash && u.pathname === location.pathname && !u.search) continue;
        u.hash = '';
        out.add(u.toString());
      } catch {
        // skip bad href
      }
    }
    return [...out];
  }, origin);
}

/**
 * @param {string} startUrl
 * @param {{ maxPages?: number, seeds?: string[] }} [opts]
 */
export function createCrawlQueue(startUrl, opts = {}) {
  const origin = new URL(startUrl).origin;
  const maxPages = opts.maxPages ?? 25;
  const seen = new Set();
  const queue = [];

  const push = (url) => {
    const n = normalizeSameOrigin(url, origin);
    if (!n || seen.has(n)) return false;
    seen.add(n);
    queue.push(n);
    return true;
  };

  push(startUrl);
  for (const s of opts.seeds || []) push(s);

  return {
    origin,
    maxPages,
    seen,
    queue,
    /** @returns {string|undefined} */
    next() {
      return queue.shift();
    },
    /** @param {string[]} links */
    enqueueLinks(links) {
      for (const link of links) {
        if (seen.size >= maxPages * 3) break;
        push(link);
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
