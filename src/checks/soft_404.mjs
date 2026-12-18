const SOFT_404_RE =
  /page not found|not found|σελίδα δεν βρέθηκε|δεν βρέθηκε|η σελίδα δεν υπάρχει/i;

/**
 * @param {{ status?: number, title?: string, h1?: string, bodyText?: string, height?: number }} page
 */
export function checkSoft404(page) {
  /** @type {Array<{ id: string, severity: string, message: string }>} */
  const findings = [];
  const status = page.status || 0;
  const blob = `${page.title || ''}\n${page.h1 || ''}\n${page.bodyText || ''}`;

  if (status >= 400) {
    findings.push({
      id: 'http_error',
      severity: 'P0',
      message: `HTTP ${status}`,
    });
    return findings;
  }

  if (status === 200 && SOFT_404_RE.test(blob)) {
    findings.push({
      id: 'soft_404',
      severity: 'P0',
      message: 'Looks like a soft-404 (HTTP 200 with not-found copy)',
    });
  }

  if (status === 200 && (page.height || 0) > 0 && (page.height || 0) < 400 && (page.bodyText || '').trim().length < 80) {
    findings.push({
      id: 'thin_page',
      severity: 'P2',
      message: 'Very short page body; may be an empty shell',
    });
  }

  return findings;
}
