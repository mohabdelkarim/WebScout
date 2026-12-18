import path from 'path';

const ALL_PAGES_CAP = 200;

/**
 * @typedef {object} AuditConfig
 * @property {string} url
 * @property {string} outDir
 * @property {boolean} crawl
 * @property {number} maxPages
 * @property {boolean} mobile
 * @property {boolean} iOwnThis
 * @property {boolean} ignoreRobots
 * @property {number} delayMs
 * @property {boolean} smart
 * @property {boolean} useSitemap
 * @property {string[]} include
 * @property {boolean} fast
 * @property {boolean} fresh
 * @property {boolean} resume
 */

/**
 * @param {string[]} argv
 * @returns {AuditConfig}
 */
export function parseArgs(argv) {
  if (!argv.length || argv[0].startsWith('-')) {
    throw new Error('audit needs a URL. Example: webscout audit https://example.com --i-own-this --pages 20');
  }

  const url = argv[0];
  try {
    // eslint-disable-next-line no-new
    new URL(url);
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }

  /** @type {AuditConfig} */
  const config = {
    url,
    outDir: '',
    crawl: false,
    maxPages: 25,
    mobile: false,
    iOwnThis: false,
    ignoreRobots: false,
    delayMs: 500,
    smart: true,
    useSitemap: false,
    include: [],
    fast: false,
    fresh: false,
    resume: false,
  };

  for (let i = 1; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--crawl') {
      config.crawl = true;
      config.useSitemap = true;
    } else if (a === '--all') {
      config.crawl = true;
      config.useSitemap = true;
      config.maxPages = ALL_PAGES_CAP;
      config.fast = true;
      if (config.delayMs === 500) config.delayMs = 0;
    } else if (a === '--fast') {
      config.fast = true;
      if (config.delayMs === 500) config.delayMs = 0;
    } else if (a === '--pages') {
      const n = Number(argv[++i]);
      if (!Number.isFinite(n) || n < 1) throw new Error('--pages must be a positive number');
      config.crawl = n > 1;
      config.maxPages = n;
      config.useSitemap = n > 1;
    } else if (a === '--max-pages') {
      config.maxPages = Number(argv[++i]);
      if (!Number.isFinite(config.maxPages) || config.maxPages < 1) {
        throw new Error('--max-pages must be a positive number');
      }
      if (config.maxPages > 1) {
        config.crawl = true;
        config.useSitemap = true;
      }
    } else if (a === '--include') {
      const raw = argv[++i];
      if (!raw) throw new Error('--include needs a URL or path');
      for (const part of raw.split(',')) {
        const p = part.trim();
        if (!p) continue;
        try {
          config.include.push(new URL(p, url).toString());
        } catch {
          throw new Error(`Bad --include value: ${p}`);
        }
      }
    } else if (a === '--no-smart') {
      config.smart = false;
    } else if (a === '--no-sitemap') {
      config.useSitemap = false;
    } else if (a === '--mobile') config.mobile = true;
    else if (a === '--i-own-this') config.iOwnThis = true;
    else if (a === '--ignore-robots') config.ignoreRobots = true;
    else if (a === '--out') {
      config.outDir = argv[++i];
      if (!config.outDir) throw new Error('--out needs a directory');
    } else if (a === '--delay-ms') {
      config.delayMs = Number(argv[++i]);
      if (!Number.isFinite(config.delayMs) || config.delayMs < 0) {
        throw new Error('--delay-ms must be >= 0');
      }
    } else if (a === '--fresh') {
      config.fresh = true;
    } else if (a === '--resume') {
      config.resume = true;
    } else {
      throw new Error(`Unknown option: ${a}`);
    }
  }

  if (!config.outDir) {
    const host = new URL(url).hostname.replace(/[^a-zA-Z0-9._-]+/g, '_');
    config.outDir = path.resolve('reports', host);
  } else {
    config.outDir = path.resolve(config.outDir);
  }

  return config;
}

export { ALL_PAGES_CAP };
