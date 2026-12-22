import fs from 'node:fs';
import path from 'node:path';
import { checkDuplicateTitles } from './checks/seo.mjs';
import { writeReports } from './report.mjs';
import {
  buildCompletedUrlSet,
  loadCheckpoint,
  loadFrontier,
  nextPageSerial,
  planRun,
  saveFrontier,
  wipeOutDirForFresh,
} from './resume.mjs';

/**
 * Everything an audit accumulates, and how it survives on disk.
 * @param {import('./config.mjs').AuditConfig} config
 */
export function openSession(config) {
  const origin = new URL(config.url).origin;
  const plan = planRun(config);
  if (plan === 'fresh') {
    wipeOutDirForFresh(config.outDir);
    console.log(`Replacing the previous audit in ${config.outDir}`);
  }
  if (plan === 'none' && config.resume) {
    console.log('No prior audit in --out; starting a new crawl.');
  }
  const loaded = plan === 'resume' ? loadCheckpoint(config.outDir) : null;
  fs.mkdirSync(path.join(config.outDir, 'pages'), { recursive: true });

  /** @type {any[]} */
  const pages = loaded ? [...loaded.pages] : [];
  /** @type {any[]} */
  const findings = loaded ? [...loaded.findings] : [];
  const completed = buildCompletedUrlSet(pages, origin);
  if (loaded) {
    console.log(
      `Resuming the interrupted crawl in ${config.outDir} (${completed.size} page(s) already captured). Use --fresh to start over.`,
    );
  }

  let serial = nextPageSerial(pages);
  let lastSave = 0;
  const startedAt = loaded?.startedAt || new Date().toISOString();

  return {
    origin,
    pages,
    findings,
    completed,
    nextSerial: () => serial++,
    /** URLs to put back in the queue: still pending, plus earlier failures. */
    queued: loaded
      ? [...loadFrontier(config.outDir), ...loaded.retry.map((url) => ({ url, score: 1000 }))]
      : [],
    headersChecked: pages.some((p) => p.headers && Object.keys(p.headers).length),

    /**
     * @param {object} robots
     * @param {Array<{ url: string, score: number }>} pending
     * @param {{ final?: boolean }} [opts]
     */
    save(robots, pending, { final = false } = {}) {
      // Rewriting everything after each of thousands of pages would be most of
      // the run time, so large crawls checkpoint every few seconds instead.
      if (!final && pages.length > 100 && Date.now() - lastSave < 5000) return null;
      lastSave = Date.now();
      saveFrontier(config.outDir, pending);
      const all = findings.filter((f) => f.id !== 'seo_title_duplicate');
      if (final) all.push(...checkDuplicateTitles(pages));
      const result = {
        url: config.url,
        startedAt,
        robots,
        pages,
        findings: all,
      };
      return { ...writeReports(result, config.outDir, { incomplete: !final }), result };
    },
  };
}
