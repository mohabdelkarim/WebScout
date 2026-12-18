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
 */

/**
 * @param {string[]} argv
 * @returns {AuditConfig}
 */
export function parseArgs(argv) {
  if (!argv.length || argv[0].startsWith('-')) {
    throw new Error('audit needs a URL. Example: webscout audit https://example.com --i-own-this');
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
  };

  for (let i = 1; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--crawl') config.crawl = true;
    else if (a === '--mobile') config.mobile = true;
    else if (a === '--i-own-this') config.iOwnThis = true;
    else if (a === '--ignore-robots') config.ignoreRobots = true;
    else if (a === '--out') {
      config.outDir = argv[++i];
      if (!config.outDir) throw new Error('--out needs a directory');
    } else if (a === '--max-pages') {
      config.maxPages = Number(argv[++i]);
      if (!Number.isFinite(config.maxPages) || config.maxPages < 1) {
        throw new Error('--max-pages must be a positive number');
      }
    } else if (a === '--delay-ms') {
      config.delayMs = Number(argv[++i]);
      if (!Number.isFinite(config.delayMs) || config.delayMs < 0) {
        throw new Error('--delay-ms must be >= 0');
      }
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
