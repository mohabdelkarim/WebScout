import fs from 'fs';
import path from 'path';
import { normalizeSameOrigin, urlKey } from './crawl.mjs';
import { writeAtomic } from './report.mjs';

/**
 * @param {import('./types.mjs').PageResult} page
 */
export function isPageSuccessfullyCaptured(page) {
  if (!page?.url) return false;
  const files = page.files || [];
  if (files.some((f) => f.endsWith('_viewport.png') || f.endsWith('_challenge.png'))) {
    return true;
  }
  if (page.blocked) return true;
  return false;
}

/**
 * @param {import('./types.mjs').PageResult[]} pages
 * @param {string} origin
 * @returns {Set<string>}
 */
export function buildCompletedUrlSet(pages, origin) {
  const done = new Set();
  for (const p of pages) {
    if (!isPageSuccessfullyCaptured(p)) continue;
    const n = normalizeSameOrigin(p.url, origin);
    if (n) done.add(urlKey(n));
  }
  return done;
}

/**
 * @param {string} url
 * @param {Set<string>} completed
 * @param {string} origin
 */
export function shouldSkipUrl(url, completed, origin) {
  const n = normalizeSameOrigin(url, origin);
  return Boolean(n && completed.has(urlKey(n)));
}

/**
 * @param {Array<{ name?: string }>} pages
 * @returns {number}
 */
export function nextPageSerial(pages) {
  let max = 0;
  for (const p of pages) {
    const m = /^(\d+)_/.exec(p.name || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

/**
 * @param {string} outDir
 */
export function hasCheckpoint(outDir) {
  return fs.existsSync(path.join(outDir, 'index.json'));
}

const OUTPUT_FILES = ['index.json', 'state.json', 'report.json', 'report.md', 'report.html'];

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Remove what a previous run wrote. Only files listed in its own index are
 * deleted, so anything else in the folder is left alone.
 * @param {string} outDir
 */
export function wipeOutDirForFresh(outDir) {
  const pages = readJson(path.join(outDir, 'index.json'));
  for (const page of Array.isArray(pages) ? pages : []) {
    for (const file of page.files || []) {
      fs.rmSync(path.join(outDir, 'pages', path.basename(file)), { force: true });
    }
  }
  for (const name of OUTPUT_FILES) {
    fs.rmSync(path.join(outDir, name), { force: true });
  }
}

/**
 * Decide what to do with whatever is already in the output folder.
 * A finished audit is replaced; an interrupted one is continued.
 * @param {{ outDir: string, url: string, fresh?: boolean, resume?: boolean }} config
 * @returns {'none'|'fresh'|'resume'}
 */
export function planRun(config) {
  if (!hasCheckpoint(config.outDir)) return 'none';
  if (config.fresh) return 'fresh';

  const report = readJson(path.join(config.outDir, 'report.json'));
  if (report?.url && new URL(report.url).origin !== new URL(config.url).origin) {
    throw new Error(
      `${config.outDir} holds an audit of ${report.url}. Use another --out, or --fresh to replace it.`,
    );
  }
  if (config.resume) return 'resume';
  return report && !report.incomplete ? 'fresh' : 'resume';
}

/**
 * @param {string} outDir
 * @param {Array<{ url: string, score: number }>} pending
 */
export function saveFrontier(outDir, pending) {
  writeAtomic(path.join(outDir, 'state.json'), JSON.stringify({ pending }));
}

/**
 * @param {string} outDir
 * @returns {Array<{ url: string, score: number }>}
 */
export function loadFrontier(outDir) {
  return readJson(path.join(outDir, 'state.json'))?.pending || [];
}

/**
 * @param {string} outDir
 * @returns {{ pages: object[], findings: object[], startedAt: string, retry: string[] } | null}
 */
export function loadCheckpoint(outDir) {
  const indexPath = path.join(outDir, 'index.json');
  if (!fs.existsSync(indexPath)) return null;

  let pages;
  try {
    pages = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  } catch {
    return null;
  }
  if (!Array.isArray(pages)) pages = [];

  let findings = [];
  let startedAt = new Date().toISOString();
  const reportPath = path.join(outDir, 'report.json');
  if (fs.existsSync(reportPath)) {
    try {
      const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
      if (Array.isArray(report.findings)) findings = report.findings;
      if (report.startedAt) startedAt = report.startedAt;
    } catch {
      // index only
    }
  }
  if (!findings.length) {
    for (const p of pages) {
      if (Array.isArray(p.findings)) findings.push(...p.findings);
    }
  }

  // Failed pages are retried: drop their rows and errors, hand back their URLs.
  const retry = pages.filter((p) => p.error).map((p) => p.url);
  return {
    pages: pages.filter((p) => !p.error),
    findings: findings.filter((f) => !(f.id === 'page_error' && retry.includes(f.url))),
    startedAt,
    retry,
  };
}