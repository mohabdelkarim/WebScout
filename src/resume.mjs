import fs from 'fs';
import path from 'path';
import { normalizeSameOrigin } from './crawl.mjs';

/**
 * @param {object} page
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
 * @param {object[]} pages
 * @param {string} origin
 * @returns {Set<string>}
 */
export function buildCompletedUrlSet(pages, origin) {
  const done = new Set();
  for (const p of pages) {
    if (!isPageSuccessfullyCaptured(p)) continue;
    const n = normalizeSameOrigin(p.url, origin);
    if (n) done.add(n);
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
  return Boolean(n && completed.has(n));
}

/**
 * @param {object[]} pages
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

/**
 * @param {string} outDir
 */
export function wipeOutDirForFresh(outDir) {
  const pagesDir = path.join(outDir, 'pages');
  if (fs.existsSync(pagesDir)) {
    fs.rmSync(pagesDir, { recursive: true, force: true });
  }
  for (const name of ['index.json', 'report.json', 'report.md']) {
    const p = path.join(outDir, name);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}

/**
 * @param {string} outDir
 * @param {string} origin
 * @returns {{ pages: object[], findings: object[], startedAt: string } | null}
 */
export function loadCheckpoint(outDir, origin) {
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

  return { pages, findings, startedAt };
}