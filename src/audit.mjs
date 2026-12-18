import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { capturePage } from './capture.mjs';
import { collectLinks, createCrawlQueue, delay, fetchSitemapSeeds } from './crawl.mjs';
import { assertConsent, fetchRobots, isPathDisallowed, webscoutUserAgent } from './robots.mjs';
import { checkSeo, checkDuplicateTitles } from './checks/seo.mjs';
import { checkSecurityHeaders } from './checks/headers.mjs';
import { checkSoft404 } from './checks/soft_404.mjs';
import { checkUx } from './checks/ux.mjs';
import { attachConsoleNetwork } from './checks/console_network.mjs';
import { writeReports, exitCodeFor } from './report.mjs';

/**
 * @param {import('./config.mjs').AuditConfig} config
 * @returns {Promise<number>}
 */
export async function runAudit(config) {
  assertConsent(config);

  fs.mkdirSync(path.join(config.outDir, 'pages'), { recursive: true });

  const robots = await fetchRobots(config.url);
  if (config.ignoreRobots) {
    console.warn('Warning: --ignore-robots is set. You are responsible for that choice.');
  }

  let delayMs = config.delayMs;
  if (robots.crawlDelay != null) {
    delayMs = Math.max(delayMs, robots.crawlDelay * 1000);
  }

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

  /** @type {any[]} */
  const pages = [];
  /** @type {any[]} */
  const findings = [];
  let hadBlock = false;
  let headersChecked = false;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: webscoutUserAgent(),
    locale: 'en-US',
  });
  const page = await context.newPage();

  let i = 0;
  while (true) {
    const url = queue.next();
    if (!url) break;
    if (pages.length >= queue.maxPages) break;

    if (!config.ignoreRobots) {
      const pathname = new URL(url).pathname;
      if (isPathDisallowed(pathname, robots.disallows)) {
        console.log(`skip (robots): ${url}`);
        continue;
      }
    }

    i += 1;
    const name = `${String(i).padStart(2, '0')}_${queue.slugify(url)}`;
    process.stdout.write(`[${pages.length + 1}/${queue.maxPages}] ${name} ... `);

    const net = attachConsoleNetwork(page);

    try {
      const captured = await capturePage(page, url, {
        outDir: config.outDir,
        name,
        mobile: config.mobile,
        fast: config.fast,
      });

      if (!headersChecked && captured.headers) {
        headersChecked = true;
        findings.push(
          ...checkSecurityHeaders(captured.headers, url).map((f) => ({ ...f, url })),
        );
      }

      if (captured.blocked) {
        hadBlock = true;
        pages.push(captured);
        findings.push({
          id: captured.blocked.kind,
          severity: 'P0',
          message: captured.blocked.reason,
          url,
        });
        console.log(`blocked (${captured.blocked.kind})`);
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

      findings.push(...pageFindings);
      pages.push({ ...captured, findings: pageFindings });
      console.log(`ok (${pageFindings.length} findings)`);

      if (config.crawl) {
        const links = await collectLinks(page, queue.origin);
        queue.enqueueLinks(links);
      }
    } catch (err) {
      hadBlock = true;
      pages.push({ name, url, error: String(err.message || err) });
      findings.push({
        id: 'page_error',
        severity: 'P0',
        message: String(err.message || err),
        url,
      });
      console.log(`FAIL: ${err.message || err}`);
    }

    if (delayMs) await delay(delayMs);
  }

  await browser.close();

  findings.push(...checkDuplicateTitles(pages));

  const result = {
    url: config.url,
    startedAt: new Date().toISOString(),
    outDir: config.outDir,
    robots: {
      ignored: config.ignoreRobots,
      disallows: robots.disallows,
      crawlDelay: robots.crawlDelay,
      error: robots.error || null,
    },
    pages,
    findings,
  };

  const paths = writeReports(result, config.outDir);
  console.log(`\nWrote ${paths.mdPath}`);
  return exitCodeFor(findings, hadBlock);
}
