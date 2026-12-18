/**
 * @param {import('playwright').Page} page
 */
export async function dismissCookies(page) {
  const candidates = [
    page.getByRole('button', { name: /accept all|accept|αποδοχή|συμφωνώ/i }),
    page.getByRole('button', { name: /essential only|μόνο τα απαραίτητα/i }),
    page.locator('button:has-text("Accept All")'),
    page.locator('.cli-plugin-main-button'),
  ];
  for (const loc of candidates) {
    try {
      if (await loc.count()) {
        await loc.first().click({ timeout: 1200 });
        await page.waitForTimeout(300);
        return true;
      }
    } catch {
      // try next
    }
  }
  return false;
}

/**
 * @param {import('playwright').Page} page
 */
export async function hideCookieBanners(page) {
  await page.evaluate(() => {
    for (const sel of [
      '.moove-gdpr-infobar',
      '#cookie-law-info-bar',
      '.cli-modal-backdrop',
      '.cky-overlay',
      '.cky-consent-container',
    ]) {
      document.querySelectorAll(sel).forEach((el) => {
        el.style.setProperty('display', 'none', 'important');
      });
    }
  });
}

/**
 * @param {import('playwright').Page} page
 */
export async function dismissOverlays(page) {
  const labels = [
    /skip|παράλειψη/i,
    /not now|όχι τώρα/i,
    /κλείσιμο|close/i,
    /pick an area|επίλεξε περιοχή/i,
    /try again|δοκίμασε ξανά/i,
  ];
  let clicked = 0;
  for (const re of labels) {
    try {
      const loc = page.getByRole('button', { name: re });
      if (await loc.count()) {
        await loc.first().click({ timeout: 1200 });
        await page.waitForTimeout(300);
        clicked += 1;
      }
    } catch {
      // try next
    }
  }
  return clicked;
}

/**
 * @param {import('playwright').Page} page
 */
export async function clearPageChrome(page) {
  await dismissCookies(page);
  await dismissOverlays(page);
  await dismissCookies(page);
  await hideCookieBanners(page);
}
