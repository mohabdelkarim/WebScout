/**
 * Minimal robots.txt parser for User-agent: * Disallow rules.
 * @param {string} text
 * @returns {{ disallows: string[], crawlDelay: number|null }}
 */
export function parseRobots(text) {
  const lines = text.split(/\r?\n/);
  /** @type {string[]} */
  const disallows = [];
  let crawlDelay = null;
  let inStar = false;

  for (const raw of lines) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (key === 'user-agent') {
      inStar = value === '*';
      continue;
    }
    if (!inStar) continue;
    if (key === 'disallow' && value) disallows.push(value);
    if (key === 'crawl-delay') {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) crawlDelay = n;
    }
  }

  return { disallows, crawlDelay };
}

/**
 * @param {string} pathName
 * @param {string[]} disallows
 */
export function isPathDisallowed(pathName, disallows) {
  for (const rule of disallows) {
    if (rule === '/') return true;
    if (pathName.startsWith(rule)) return true;
  }
  return false;
}

/**
 * @param {string} startUrl
 * @returns {Promise<{ disallows: string[], crawlDelay: number|null, raw: string|null, error?: string }>}
 */
export async function fetchRobots(startUrl) {
  const origin = new URL(startUrl).origin;
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      headers: { 'user-agent': webscoutUserAgent() },
      redirect: 'follow',
    });
    if (!res.ok) {
      return { disallows: [], crawlDelay: null, raw: null, error: `HTTP ${res.status}` };
    }
    const raw = await res.text();
    const parsed = parseRobots(raw);
    return { ...parsed, raw };
  } catch (err) {
    return { disallows: [], crawlDelay: null, raw: null, error: String(err.message || err) };
  }
}

export function webscoutUserAgent() {
  return 'WebScout/0.1 (+https://github.com/mohabdelkarim/WebScout; local audit CLI)';
}

/**
 * @param {import('./config.mjs').AuditConfig} config
 */
export function assertConsent(config) {
  const host = new URL(config.url).hostname;
  const local =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local');
  if (local) return;
  if (!config.iOwnThis) {
    throw new Error(
      'Refusing remote audit without --i-own-this. Only scan sites you own or have permission to test.',
    );
  }
}
