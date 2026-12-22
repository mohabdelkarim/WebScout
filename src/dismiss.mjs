/**
 * WebScout only ever clicks controls that belong to a known consent manager.
 * Anything else on the page is hidden with CSS, never clicked, so an audit
 * cannot trigger actions on the site.
 *
 * Reject controls come first: an audit should not opt in to tracking.
 */
const CONSENT_CONTROLS = [
  '#onetrust-reject-all-handler',
  '#CybotCookiebotDialogBodyButtonDecline',
  '.cky-btn-reject',
  '#cookie_action_close_header_reject',
  '.cmplz-deny',
  '.moove-gdpr-infobar-reject-btn',
  '.cc-deny',
  '#onetrust-accept-btn-handler',
  '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
  '.cky-btn-accept',
  '.cli-plugin-main-button',
  '.cmplz-accept',
  '.moove-gdpr-infobar-allow-all',
  '.cc-dismiss',
];

const BANNERS = [
  '#onetrust-consent-sdk',
  '#onetrust-banner-sdk',
  '#CybotCookiebotDialog',
  '#CybotCookiebotDialogBodyUnderlay',
  '.cky-overlay',
  '.cky-consent-container',
  '#cookie-law-info-bar',
  '.cli-modal-backdrop',
  '.cmplz-cookiebanner',
  '.moove-gdpr-infobar',
  '.cc-window',
  '.pum-overlay',
  '.modal-backdrop',
];

/**
 * @param {import('playwright').Page} page
 * @returns {Promise<boolean>} true when a consent control was clicked
 */
export async function dismissCookies(page) {
  for (const selector of CONSENT_CONTROLS) {
    const control = page.locator(selector).first();
    try {
      if (await control.isVisible()) {
        await control.click({ timeout: 1200 });
        await page.waitForTimeout(300);
        return true;
      }
    } catch {
      // covered or detached: try the next one
    }
  }
  return false;
}

/**
 * Hide leftover banners and blocking popups without interacting with them.
 * @param {import('playwright').Page} page
 */
export async function hideOverlays(page) {
  await page.evaluate((selectors) => {
    const hide = (el) => el.style.setProperty('display', 'none', 'important');
    document.querySelectorAll(selectors.join(',')).forEach(hide);
    document.querySelectorAll('[role="dialog"], [aria-modal="true"]').forEach((el) => {
      if (getComputedStyle(el).position === 'fixed') hide(el);
    });
    // Home-grown banners: floating, short, about cookies, with something to press.
    for (const el of document.querySelectorAll('body *')) {
      if (getComputedStyle(el).position !== 'fixed') continue;
      const text = el.textContent || '';
      if (text.length < 1200 && /cookie/i.test(text) && el.querySelector('button, a')) hide(el);
      // Welcome screens: full-viewport and offering a way past them. A fixed
      // app shell has no such button and is left alone.
      const box = el.getBoundingClientRect();
      const covers = box.width >= innerWidth * 0.95 && box.height >= innerHeight * 0.95;
      const skippable = [...el.querySelectorAll('button')].some((b) =>
        /^\s*(skip|παράλειψη|not now|όχι τώρα)\s*$/i.test(b.textContent || ''),
      );
      if (covers && skippable) hide(el);
    }
  }, BANNERS);
}

/**
 * @param {import('playwright').Page} page
 */
export async function clearPageChrome(page) {
  await dismissCookies(page);
  await hideOverlays(page);
}
