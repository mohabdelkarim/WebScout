import path from 'path';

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
 * @property {boolean} a11y
 */

function takeValue(argv, i, flag, what) {
  const value = argv[i];
  if (!value || value.startsWith('--')) throw new Error(`${flag} needs ${what}`);
  return value;
}

function pageCount(argv, i, flag) {
  const n = Number(takeValue(argv, i, flag, 'a number'));
  if (!Number.isInteger(n) || n < 1) throw new Error(`${flag} must be a whole number above 0`);
  return n;
}

/**
 * @param {string[]} argv
 * @returns {AuditConfig}
 */
export function parseArgs(argv) {
  if (!argv.length || argv[0].startsWith('-')) {
    throw new Error('audit needs a URL. Example: webscout audit https://example.com --i-own-this --pages 20');
  }

  const url = argv[0];
  let protocol;
  try {
    protocol = new URL(url).protocol;
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }
  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new Error(`Only http and https URLs can be audited: ${url}`);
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
    a11y: true,
  };
  let explicitDelay = false;
  let noSitemap = false;
  let all = false;
  let explicitPages = false;

  for (let i = 1; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--crawl') {
      config.crawl = true;
    } else if (a === '--all') {
      all = true;
      config.fast = true;
    } else if (a === '--fast') {
      config.fast = true;
    } else if (a === '--pages' || a === '--max-pages') {
      config.maxPages = pageCount(argv, ++i, a);
      config.crawl = config.maxPages > 1;
      explicitPages = true;
    } else if (a === '--include') {
      for (const part of takeValue(argv, ++i, a, 'a URL or path').split(',')) {
        const p = part.trim();
        if (!p) continue;
        try {
          config.include.push(new URL(p, url).toString());
        } catch {
          throw new Error(`Bad --include value: ${p}`);
        }
      }
    } else if (a === '--out') {
      config.outDir = takeValue(argv, ++i, a, 'a directory');
    } else if (a === '--delay-ms') {
      config.delayMs = Number(takeValue(argv, ++i, a, 'a number'));
      if (!Number.isFinite(config.delayMs) || config.delayMs < 0) {
        throw new Error('--delay-ms must be >= 0');
      }
      explicitDelay = true;
    } else if (a === '--no-smart') config.smart = false;
    else if (a === '--no-sitemap') noSitemap = true;
    else if (a === '--no-a11y') config.a11y = false;
    else if (a === '--mobile') config.mobile = true;
    else if (a === '--i-own-this') config.iOwnThis = true;
    else if (a === '--ignore-robots') config.ignoreRobots = true;
    else if (a === '--fresh') config.fresh = true;
    else if (a === '--resume') config.resume = true;
    else throw new Error(`Unknown option: ${a}`);
  }

  // --all means every page that can be found; --pages still limits it.
  if (all && !explicitPages) {
    config.maxPages = Infinity;
    config.crawl = true;
  }
  config.useSitemap = config.crawl && !noSitemap;
  if (config.fast && !explicitDelay) config.delayMs = 0;

  if (!config.outDir) {
    const host = new URL(url).hostname.replace(/[^a-zA-Z0-9._-]+/g, '_');
    config.outDir = path.resolve('reports', host);
  } else {
    config.outDir = path.resolve(config.outDir);
  }

  return config;
}
