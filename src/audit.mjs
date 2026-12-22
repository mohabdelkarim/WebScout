import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { capturePage } from './capture.mjs';
import {
  collectLinks,
  createCrawlQueue,
  delay,
  fetchSitemapSeeds,
  normalizeSameOrigin,
  urlKey,
} from './crawl.mjs';
import { assertConsent, fetchRobots, isPathDisallowed, webscoutUserAgent } from './robots.mjs';
import { resolveStartUrl } from './start_url.mjs';
import { checkSeo, checkDuplicateTitles } from './checks/seo.mjs';
import { checkSecurityHeaders } from './checks/headers.mjs';
import { checkSoft404 } from './checks/soft_404.mjs';
import { checkUx } from './checks/ux.mjs';
import { attachConsoleNetwork } from './checks/console_network.mjs';
import { writeReports, exitCodeFor } from './report.mjs';
import {
  buildCompletedUrlSet,
  loadCheckpoint,
  loadFrontier,
  nextPageSerial,
  saveFrontier,
  planRun,
  shouldSkipUrl,
  wipeOutDirForFresh,
} from './resume.mjs';

/**
 * @param {object} state
 * @param {import('./config.mjs').AuditConfig} config
 * @param {object} robots
 * @param {ReturnType<typeof createCrawlQueue>} queue
 */
function persistCheckpoint(state, config, robots, queue) {
  saveFrontier(config.outDir, queue.pending());
  const result = {
    url: config.url,
    startedAt: state.startedAt,
    outDir: config.outDir,
    robots: {
      ignored: config.ignoreRobots,
      disallows: robots.disallows,
      crawlDelay: robots.crawlDelay,
      error: robots.error || null,
    },
    pages: state.pages,
    findings: state.findings,
  };
  writeReports(result, config.outDir, { incomplete: true });
}

/**
 * @param {import('./config.mjs').AuditConfig} input
 * @returns {Promise<number>}
 */
export async function runAudit(input) {
  assertConsent(input);
  const url = await resolveStartUrl(input.url, { 'user-agent': webscoutUserAgent() });
  if (url !== input.url) console.log(`Start URL redirects to ${url}`);
  const config = { ...input, url };

  const origin = new URL(config.url).origin;
  const plan = planRun(config);

  if (plan === 'fresh') {
    wipeOutDirForFresh(config.outDir);
    console.log(`Replacing the previous audit in ${config.outDir}`);
  }

  const resuming = plan === 'resume';
  if (resuming) {
    const captured = buildCompletedUrlSet(
      loadCheckpoint(config.outDir, origin)?.pages || [],
      origin,
    ).size;
    console.log(
      `Resuming the interrupted crawl in ${config.outDir} (${captured} page(s) already captured). Use --fresh to start over.`,
    );
  } else if (config.resume && plan === 'none') {
    console.log('No prior index.json in --out; starting a new crawl.');
  }

  fs.mkdirSync(path.join(config.outDir, 'pages'), { recursive: true });

  const robots = await fetchRobots(config.url);
  if (config.ignoreRobots) {
    console.warn('Warning: --ignore-robots is set. You are responsible for that choice.');
  }

  let delayMs = config.delayMs;
  if (robots.crawlDelay != null) {
    delayMs = Math.max(delayMs, robots.crawlDelay * 1000);
  }

  const blockedByRobots = (target) => {
    if (config.ignoreRobots) return false;
    const { pathname, search } = new URL(target);
    return isPathDisallowed(pathname + search, robots.rules);
  };

  /** @type {string[]} */
  const seeds = [...(config.include || [])];
  if (config.crawl && config.useSitemap) {
    process.stdout.write('sitemap ... ');
    const fromSm = await fetchSitemapSeeds(config.url, {
      headers: { 'user-agent': webscoutUserAgent() },
    });
    seeds.push(...fromSm.slice(0, config.maxPages * 2));
    console.log(fromSm.length ? `${fromSm.length} urls` : 'none');
  }

  const queue = createCrawlQueue(config.url, {
    maxPages: config.crawl ? config.maxPages : 1,
    seeds,
    smart: config.smart,
  });

  console.log(
    config.crawl
      ? `crawl up to ${queue.maxPages} pages (smart=${config.smart !== false ? 'on' : 'off'})`
      : 'single page (pass --pages N or --all to capture more)',
  );

  const loaded = resuming ? loadCheckpoint(config.outDir, origin) : null;
  if (loaded) queue.restore(loaded.retry.map((url) => ({ url, score: 1000 })));

  const state = {
    startedAt: loaded?.startedAt || new Date().toISOString(),
    pages: loaded ? [...loaded.pages] : [],
    findings: loaded ? [...loaded.findings] : [],
  };

  if (resuming) queue.restore(loadFrontier(config.outDir));

  const completedUrls = buildCompletedUrlSet(state.pages, origin);
  let pageSerial = nextPageSerial(state.pages);

  let hadBlock = state.pages.some((p) => p.blocked || p.error);
  let headersChecked =
    state.findings.some((f) => String(f.id || '').startsWith('sec_')) ||
    state.pages.some((p) => p.headers && Object.keys(p.headers).length);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: webscoutUserAgent(),
    locale: 'en-US',
  });
  const page = await context.newPage();

  try {
    // Check the cap before taking a URL, so none is lost from the saved queue.
    while (state.pages.length < queue.maxPages) {
      const url = queue.next();
      if (!url) break;

      if (shouldSkipUrl(url, completedUrls, origin)) {
        console.log(`skip (done): ${url}`);
        continue;
      }

      if (blockedByRobots(url)) {
        console.log(`skip (robots): ${url}`);
        continue;
      }

      const name = `${String(pageSerial).padStart(2, '0')}_${queue.slugify(url)}`;
      pageSerial += 1;
      process.stdout.write(`[${state.pages.length + 1}/${queue.maxPages}] ${name} ... `);

      let net;
      try {
        net = attachConsoleNetwork(page);
      } catch (err) {
        console.log(`FAIL (setup): ${err.message || err}`);
        hadBlock = true;
        continue;
      }

      try {
        const captured = await capturePage(page, url, {
          outDir: config.outDir,
          name,
          mobile: config.mobile,
          fast: config.fast,
        });

        // A redirect can land somewhere the crawl must not record.
        const landed = new URL(captured.finalUrl);
        if (landed.origin !== origin || blockedByRobots(captured.finalUrl)) {
          for (const file of captured.files) {
            fs.rmSync(path.join(config.outDir, 'pages', file), { force: true });
          }
          console.log(`skipped (redirects to ${captured.finalUrl})`);
          completedUrls.add(urlKey(url));
          continue;
        }

        if (!headersChecked && captured.headers) {
          headersChecked = true;
          state.findings.push(
            ...checkSecurityHeaders(captured.headers, captured.finalUrl).map((f) => ({ ...f, url })),
          );
        }

        if (captured.blocked) {
          hadBlock = true;
          state.pages.push(captured);
          state.findings.push({
            id: captured.blocked.kind,
            severity: 'P0',
            message: captured.blocked.reason,
            url,
          });
          console.log(`blocked (${captured.blocked.kind})`);
          const norm = normalizeSameOrigin(url, origin);
          if (norm) completedUrls.add(urlKey(norm));
          persistCheckpoint(state, config, robots, queue);
          if (delayMs) await delay(delayMs);
          continue;
        }

        const html = await page.content();
        const pageFindings = [
          ...checkSeo({ title: captured.title, html, url, h1: captured.h1 }),
          ...checkSoft404(captured),
          ...checkUx({ hasViewportMeta: captured.hasViewportMeta, html }),
          ...net.flush(),
        ].map((f) => ({ ...f, url }));

        state.findings.push(...pageFindings);
        state.pages.push({ ...captured, findings: pageFindings });
        console.log(`ok (${pageFindings.length} findings)`);

        const norm = normalizeSameOrigin(url, origin);
        if (norm) completedUrls.add(urlKey(norm));

        if (config.crawl) {
          const links = await collectLinks(page, queue.origin);
          queue.enqueueLinks(links);
        }

        persistCheckpoint(state, config, robots, queue);
      } catch (err) {
        hadBlock = true;
        state.pages.push({ name, url, error: String(err.message || err) });
        state.findings.push({
          id: 'page_error',
          severity: 'P0',
          message: String(err.message || err),
          url,
        });
        console.log(`FAIL: ${err.message || err}`);
        persistCheckpoint(state, config, robots, queue);
      }

      if (delayMs) await delay(delayMs);
    }
  } finally {
    await browser.close().catch(() => {});
  }

  if (!state.pages.length) {
    hadBlock = true;
    state.findings.push({
      id: 'nothing_audited',
      severity: 'P0',
      message: 'No page could be checked (robots.txt may disallow it; see --ignore-robots)',
      url: config.url,
    });
  }

  state.findings = state.findings.filter((f) => f.id !== 'seo_title_duplicate');
  state.findings.push(...checkDuplicateTitles(state.pages));

  const result = {
    url: config.url,
    startedAt: state.startedAt,
    outDir: config.outDir,
    robots: {
      ignored: config.ignoreRobots,
      disallows: robots.disallows,
      crawlDelay: robots.crawlDelay,
      error: robots.error || null,
    },
    pages: state.pages,
    findings: state.findings,
  };

  saveFrontier(config.outDir, queue.pending());
  const paths = writeReports(result, config.outDir);
  console.log(`\nWrote ${paths.mdPath}`);
  return exitCodeFor(state.findings, hadBlock);
}