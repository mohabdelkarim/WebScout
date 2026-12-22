/**
 * @typedef {{ allow: boolean, path: string }} RobotsRule
 */

const AGENT = 'webscout';

/**
 * robots.txt parser following RFC 9309: grouped user-agents, Allow/Disallow
 * with wildcards, and a group naming WebScout taking precedence over "*".
 * @param {string} text
 * @returns {{ rules: RobotsRule[], disallows: string[], crawlDelay: number|null }}
 */
export function parseRobots(text) {
  /** @type {Array<{ agents: string[], rules: RobotsRule[], crawlDelay: number|null }>} */
  const groups = [];
  /** @type {(typeof groups)[number] | null} */
  let group = null;
  let readingAgents = false;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (key === 'user-agent') {
      if (!readingAgents || !group) {
        group = { agents: [], rules: [], crawlDelay: null };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
      readingAgents = true;
      continue;
    }
    if (!group) continue;
    if (key !== 'allow' && key !== 'disallow' && key !== 'crawl-delay') continue;
    readingAgents = false;

    if (key === 'crawl-delay') {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) group.crawlDelay = n;
    } else if (value) {
      group.rules.push({ allow: key === 'allow', path: value });
    }
  }

  const named = groups.filter((g) => g.agents.includes(AGENT));
  const chosen = named.length ? named : groups.filter((g) => g.agents.includes('*'));
  const rules = chosen.flatMap((g) => g.rules);
  return {
    rules,
    disallows: rules.filter((r) => !r.allow).map((r) => r.path),
    crawlDelay: chosen.find((g) => g.crawlDelay != null)?.crawlDelay ?? null,
  };
}

function ruleMatches(rule, target) {
  const anchored = rule.endsWith('$');
  const body = anchored ? rule.slice(0, -1) : rule;
  const pattern = body
    .split('*')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${pattern}${anchored ? '$' : ''}`).test(target);
}

/**
 * The longest matching rule wins; Allow wins a tie.
 * @param {string} target path plus query string
 * @param {RobotsRule[]} rules
 */
export function isPathDisallowed(target, rules) {
  /** @type {RobotsRule | null} */
  let best = null;
  for (const rule of rules) {
    if (!ruleMatches(rule.path, target)) continue;
    const length = rule.path.length - (best?.path.length ?? -1);
    if (length > 0 || (length === 0 && rule.allow)) best = rule;
  }
  return Boolean(best && !best.allow);
}

/**
 * @param {string} startUrl
 * @returns {Promise<{ rules: RobotsRule[], disallows: string[], crawlDelay: number|null, raw: string|null, error?: string }>}
 */
export async function fetchRobots(startUrl) {
  const origin = new URL(startUrl).origin;
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      headers: { 'user-agent': webscoutUserAgent() },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      return { rules: [], disallows: [], crawlDelay: null, raw: null, error: `HTTP ${res.status}` };
    }
    const raw = await res.text();
    const parsed = parseRobots(raw);
    return { ...parsed, raw };
  } catch (err) {
    return { rules: [], disallows: [], crawlDelay: null, raw: null, error: String(err.message || err) };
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
    host === '[::1]' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local');
  if (local) return;
  if (!config.iOwnThis) {
    throw new Error(
      'Refusing remote audit without --i-own-this. Only scan sites you own or have permission to test.',
    );
  }
}
