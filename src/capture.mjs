import fs from 'fs';
import path from 'path';
import { clearPageChrome, hideOverlays } from './dismiss.mjs';
import { scrollAndUnlazy, unlazy } from './unlazy.mjs';
import { detectChallenge } from './challenges.mjs';

/**
 * Let client-side rendering finish. Sites that never go quiet are fine.
 * @param {import('playwright').Page} page
 * @param {boolean} fast
 */
async function settle(page, fast) {
  // Content fetched after load matters to the checks, so fast mode waits for a
  // quiet network too, just not for as long.
  await page.waitForLoadState('networkidle', { timeout: fast ? 3000 : 5000 }).catch(() => {});
  if (!fast) await page.waitForTimeout(1500);
}

/**
 * Single-page apps can stay blank, or cover the screen, while they boot. Wait
 * (briefly) until there is text and no empty full-viewport overlay.
 * @param {import('playwright').Page} page
 */
async function waitForSplash(page) {
  // Scans styles rather than hit-testing: loaders are often click-through.
  const clear = () => {
    if (!document.body?.innerText.trim()) return false;
    const loading = document.querySelectorAll('[aria-busy="true"], [data-slot="skeleton"], [class*="skeleton" i]');
    if ([...loading].some((el) => el.getClientRects().length)) return false;
    for (const el of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('body *'))) {
      const style = getComputedStyle(el);
      if (style.position !== 'fixed' || style.visibility === 'hidden' || Number(style.opacity) < 0.1) continue;
      const box = el.getBoundingClientRect();
      if (box.width < innerWidth * 0.95 || box.height < innerHeight * 0.95 || box.top > 1) continue;
      // Transparent full-screen layers (toast areas and the like) hide nothing.
      const painted = style.backgroundImage !== 'none' || !/rgba\(.*, 0\)|transparent/.test(style.backgroundColor);
      if (painted && el.innerText.trim().length <= 80) return false;
    }
    return true;
  };
  await page.waitForFunction(clear, undefined, { timeout: 8000, polling: 250 }).catch(() => {});
}

/**
 * @param {import('playwright').Page} page
 * @param {string} url
 * @param {{ outDir: string, name: string, mobile?: boolean, fast?: boolean }} opts
 */
export async function capturePage(page, url, opts) {
  const pagesDir = path.join(opts.outDir, 'pages');
  fs.mkdirSync(pagesDir, { recursive: true });
  const fast = Boolean(opts.fast);
  const navTimeout = fast ? 30000 : 90000;

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: navTimeout });
  const status = response ? response.status() : 0;
  const headers = response ? response.headers() : {};
  await page.waitForTimeout(fast ? 250 : 800);

  const challenge = await detectChallenge(page, { requestedUrl: url, status });
  if (challenge) {
    const evidence = path.join(pagesDir, `${opts.name}_challenge.png`);
    await page.screenshot({ path: evidence, fullPage: false, type: 'png' });
    return {
      name: opts.name,
      url,
      finalUrl: page.url(),
      status,
      headers,
      title: await page.title(),
      h1: '',
      height: 0,
      bodyText: '',
      hasViewportMeta: false,
      blocked: challenge,
      files: [path.basename(evidence)],
    };
  }

  await settle(page, fast);
  await waitForSplash(page);
  await clearPageChrome(page);
  if (fast) {
    await unlazy(page);
  } else {
    await scrollAndUnlazy(page);
    await settle(page, fast);
  }
  // Some popups only appear after a delay or on scroll.
  await hideOverlays(page);

  const meta = await page.evaluate(() => ({
    title: document.title || '',
    h1: document.querySelector('h1')?.textContent?.trim() || '',
    scrollHeight: Math.max(
      document.documentElement?.scrollHeight || 0,
      document.body?.scrollHeight || 0,
    ),
    bodyText: (document.body?.innerText || '').slice(0, 500),
    hasViewportMeta: Boolean(document.querySelector('meta[name="viewport"]')),
    description:
      document.querySelector('meta[name="description" i]')?.getAttribute('content')?.trim() || '',
    h1Count: document.querySelectorAll('h1').length,
    hasCanonical: Boolean(document.querySelector('link[rel="canonical" i]')),
    hasOgTitle: Boolean(document.querySelector('meta[property="og:title"]')),
  }));

  /** @type {string[]} */
  const files = [];
  const viewportPath = path.join(pagesDir, `${opts.name}_viewport.png`);
  await page.screenshot({ path: viewportPath, fullPage: false, type: 'png' });
  files.push(path.basename(viewportPath));

  // Small preview that the HTML report embeds.
  const thumbPath = path.join(pagesDir, `${opts.name}_thumb.jpg`);
  await page.screenshot({ path: thumbPath, type: 'jpeg', quality: 45, scale: 'css' });
  files.push(path.basename(thumbPath));

  if (!fast) {
    const fullPath = path.join(pagesDir, `${opts.name}_full.png`);
    await page.screenshot({ path: fullPath, fullPage: true, type: 'png' });
    files.push(path.basename(fullPath));
  }

  if (opts.mobile) {
    const mobilePath = path.join(pagesDir, `${opts.name}_mobile.png`);
    const mobile = await page.context().newPage();
    await mobile.setViewportSize({ width: 390, height: 844 });
    await mobile.goto(url, { waitUntil: 'domcontentloaded', timeout: navTimeout });
    await mobile.waitForTimeout(400);
    await settle(mobile, false);
    await waitForSplash(mobile);
    await clearPageChrome(mobile);
    await scrollAndUnlazy(mobile);
    await hideOverlays(mobile);
    await mobile.screenshot({ path: mobilePath, fullPage: false, type: 'png' });
    await mobile.close();
    files.push(path.basename(mobilePath));
  }

  return {
    name: opts.name,
    url,
    finalUrl: page.url(),
    status,
    headers,
    title: meta.title,
    h1: meta.h1,
    height: meta.scrollHeight,
    bodyText: meta.bodyText,
    hasViewportMeta: meta.hasViewportMeta,
    description: meta.description,
    h1Count: meta.h1Count,
    hasCanonical: meta.hasCanonical,
    hasOgTitle: meta.hasOgTitle,
    files,
  };
}
