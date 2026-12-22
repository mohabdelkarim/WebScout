const NOISE = /favicon|fonts\.g|analytics|gtm/i;

/**
 * Collect page errors and failed requests until flush() is called.
 * @param {import('playwright').Page} page
 */
export function attachConsoleNetwork(page) {
  /** @type {string[]} */
  const pageErrors = [];
  /** @type {string[]} */
  const failed = [];

  const onPageError = (/** @type {Error} */ err) => pageErrors.push(String(err.message || err));
  const onRequestFailed = (/** @type {import('playwright').Request} */ req) =>
    failed.push(`${req.failure()?.errorText || 'failed'} ${req.url()}`);

  page.on('pageerror', onPageError);
  page.on('requestfailed', onRequestFailed);

  return {
    /** Stop listening and report. Safe to call more than once. */
    flush() {
      page.off('pageerror', onPageError);
      page.off('requestfailed', onRequestFailed);
      /** @type {import('./seo.mjs').Finding[]} */
      const findings = [];
      if (pageErrors.length) {
        findings.push({
          id: 'js_page_error',
          severity: 'P1',
          message: `${pageErrors.length} page error(s); first: ${pageErrors[0]}`,
        });
      }
      const interesting = failed.filter((f) => !NOISE.test(f));
      if (interesting.length >= 3) {
        findings.push({
          id: 'net_failed_requests',
          severity: 'P2',
          message: `${interesting.length} failed requests (sample: ${interesting[0]})`,
        });
      }
      return findings;
    },
  };
}
