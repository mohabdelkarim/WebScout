import { chromium } from 'playwright';
import { collectLinks, createCrawlQueue, delay, fetchSitemapSeeds, urlKey } from './crawl.mjs';
import { assertConsent, fetchRobots, isPathDisallowed, webscoutUserAgent } from './robots.mjs';
import { resolveStartUrl } from './start_url.mjs';
import { checkSecurityHeaders } from './checks/headers.mjs';
import { exitCodeFor } from './report.mjs';
import { openSession } from './session.mjs';
import { shouldSkipUrl } from './resume.mjs';
import { auditPage, judgeRedirect } from './page_audit.mjs';

/** @param {import('./config.mjs').AuditConfig} config */
async function buildQueue(config) {
  const seeds = [...(config.include || [])];
  if (config.crawl && config.useSitemap) {
    process.stdout.write('sitemap ... ');
    const found = await fetchSitemapSeeds(config.url, {
      headers: { 'user-agent': webscoutUserAgent() },
    });
    seeds.push(...found.slice(0, config.maxPages * 2));
    console.log(found.length ? `${found.length} urls` : 'none');
  }
  const limit = Number.isFinite(config.maxPages) ? `up to ${config.maxPages} pages` : 'every page found';
  console.log(
    config.crawl
      ? `crawl ${limit} (smart=${config.smart !== false ? 'on' : 'off'})`
      : 'single page (pass --pages N or --all to capture more)',
  );
  return createCrawlQueue(config.url, {
    maxPages: config.crawl ? config.maxPages : 1,
    seeds,
    smart: config.smart,
  });
}

/**
 * @param {import('playwright').Page} page
 * @param {import('./config.mjs').AuditConfig} config
 */
async function crawl(page, config, { queue, session, robots, robotsSummary }) {
  const delayMs = Math.max(config.delayMs, (robots.crawlDelay ?? 0) * 1000);
  const blockedByRobots = (/** @type {string} */ target) => {
    if (config.ignoreRobots) return false;
    const { pathname, search } = new URL(target);
    return isPathDisallowed(pathname + search, robots.rules);
  };
  // Pages already recorded, so several URLs redirecting to one count once.
  const landed = new Set(session.pages.map((p) => urlKey(p.finalUrl || p.url)));
  const allowed = (/** @type {string} */ requested, /** @type {string} */ finalUrl) =>
    judgeRedirect(requested, finalUrl).sameSite &&
    !blockedByRobots(finalUrl) &&
    !(urlKey(requested) !== urlKey(finalUrl) && landed.has(urlKey(finalUrl)));
  let headersChecked = session.headersChecked;

  // Check the cap before taking a URL, so none is lost from the saved queue.
  while (session.pages.length < queue.maxPages) {
    const url = queue.next();
    if (!url) break;
    if (shouldSkipUrl(url, session.completed, session.origin)) continue;
    if (blockedByRobots(url)) {
      console.log(`skip (robots): ${url}`);
      continue;
    }

    const name = `${String(session.nextSerial()).padStart(2, '0')}_${queue.slugify(url)}`;
    // With no limit the total is what is known so far, and grows while crawling.
    const total = Math.min(queue.maxPages, session.pages.length + 1 + queue.pending().length);
    process.stdout.write(`[${session.pages.length + 1}/${total}] ${name} ... `);

    try {
      const outcome = await auditPage(page, url, { config, name, allowed });
      if ('skipped' in outcome) {
        console.log(`skipped (redirects to ${outcome.skipped})`);
        session.completed.add(urlKey(url));
        continue;
      }
      const { captured, findings } = outcome;

      if (!headersChecked && captured.headers) {
        headersChecked = true;
        const headerFindings = checkSecurityHeaders(captured.headers, captured.finalUrl);
        session.findings.push(...headerFindings.map((f) => ({ ...f, url })));
      }

      session.findings.push(...findings);
      session.pages.push(captured.blocked ? captured : { ...captured, findings });
      session.completed.add(urlKey(url));
      landed.add(urlKey(captured.finalUrl));
      console.log(
        captured.blocked ? `blocked (${captured.blocked.kind})` : `ok (${findings.length} findings)`,
      );

      if (config.crawl && !captured.blocked) {
        queue.enqueueLinks(await collectLinks(page, queue.origin));
      }
    } catch (err) {
      const message = String(err instanceof Error ? err.message : err);
      session.pages.push({ name, url, error: message });
      session.findings.push({ id: 'page_error', severity: 'P0', message, url });
      console.log(`FAIL: ${message}`);
    }

    session.save(robotsSummary, queue.pending());
    if (delayMs) await delay(delayMs);
  }
}

/**
 * @param {import('./config.mjs').AuditConfig} input
 * @returns {Promise<number>} process exit code
 */
export async function runAudit(input) {
  assertConsent(input);
  const url = await resolveStartUrl(input.url, { 'user-agent': webscoutUserAgent() });
  if (url !== new URL(input.url).href) console.log(`Start URL redirects to ${url}`);
  const config = { ...input, url };

  const session = openSession(config);
  const robots = await fetchRobots(config.url);
  if (config.ignoreRobots) {
    console.warn('Warning: --ignore-robots is set. You are responsible for that choice.');
  }
  // report.json is meant to be shared, so it holds no local paths.
  const robotsSummary = {
    ignored: config.ignoreRobots,
    disallows: robots.disallows,
    crawlDelay: robots.crawlDelay,
    error: robots.error || null,
  };

  const queue = await buildQueue(config);
  queue.restore(session.queued);

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: webscoutUserAgent(),
      locale: 'en-US',
    });
    await crawl(await context.newPage(), config, { queue, session, robots, robotsSummary });
  } finally {
    await browser.close().catch(() => {});
  }

  if (!session.pages.length) {
    session.findings.push({
      id: 'nothing_audited',
      severity: 'P0',
      message: 'No page could be checked (robots.txt may disallow it; see --ignore-robots)',
      url: config.url,
    });
  }

  const saved = session.save(robotsSummary, queue.pending(), { final: true });
  if (!saved) throw new Error('The final report was not written');
  const { mdPath, htmlPath, result } = saved;
  console.log(`\nReport: ${htmlPath}\nAlso:   ${mdPath}`);
  const incomplete = !session.pages.length || session.pages.some((p) => p.blocked || p.error);
  return exitCodeFor(result.findings, incomplete);
}
