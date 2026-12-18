/**
 * Attach listeners; call flush() after the page work.
 * @param {import('playwright').Page} page
 */
export function attachConsoleNetwork(page) {
  /** @type {string[]} */
  const pageErrors = [];
  /** @type {string[]} */
  const failed = [];

  page.on('pageerror', (err) => {
    pageErrors.push(String(err.message || err));
  });
  page.on('requestfailed', (req) => {
    failed.push(`${req.failure()?.errorText || 'failed'} ${req.url()}`);
  });

  return {
    /**
     * @returns {Array<{ id: string, severity: string, message: string }>}
     */
    flush() {
      /** @type {Array<{ id: string, severity: string, message: string }>} */
      const findings = [];
      if (pageErrors.length) {
        findings.push({
          id: 'js_page_error',
          severity: 'P1',
          message: `${pageErrors.length} page error(s); first: ${pageErrors[0]}`,
        });
      }
      const interesting = failed.filter((f) => !/favicon|fonts\.g|analytics|gtm/i.test(f));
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
