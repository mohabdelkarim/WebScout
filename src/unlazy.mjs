/**
 * Force lazy images/backgrounds to their real sources before screenshots.
 * @param {import('playwright').Page} page
 * @returns {Promise<number>} number of images updated
 */
export async function unlazy(page) {
  return page.evaluate(() => {
    let n = 0;
    document.querySelectorAll('img').forEach((img) => {
      const attrs = ['data-src', 'data-lazy-src', 'data-wood-src', 'data-original'];
      /** @type {string | null} */
      let real = null;
      for (const a of attrs) {
        const v = img.getAttribute(a);
        if (v && !v.includes('lazy.svg') && !v.startsWith('data:')) {
          real = v;
          break;
        }
      }
      const srcset = img.getAttribute('data-srcset') || img.getAttribute('data-lazy-srcset');
      if (srcset) img.setAttribute('srcset', srcset);
      if (real) {
        img.setAttribute('src', real);
        img.classList.remove('lazyload', 'lazyloading', 'wd-lazy-fade');
        img.classList.add('lazyloaded');
        n += 1;
      }
      if (img.loading === 'lazy') img.loading = 'eager';
    });
    /** @type {NodeListOf<HTMLElement>} */ (
      document.querySelectorAll('[data-bg],[data-wood-bg]')
    ).forEach((el) => {
      const bg = el.getAttribute('data-bg') || el.getAttribute('data-wood-bg');
      if (bg) el.style.backgroundImage = `url("${bg}")`;
    });
    return n;
  });
}

/**
 * Scroll the page so lazy loaders fire, then unlazy.
 * @param {import('playwright').Page} page
 */
export async function scrollAndUnlazy(page) {
  await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const total = Math.max(
      document.documentElement?.scrollHeight || 0,
      document.body?.scrollHeight || 0,
    );
    const step = Math.max(400, Math.floor(window.innerHeight * 0.75));
    for (let y = 0; y < total; y += step) {
      window.scrollTo(0, y);
      await sleep(100);
    }
    window.scrollTo(0, 0);
  });
  await unlazy(page);
  await page.waitForTimeout(400);
}
