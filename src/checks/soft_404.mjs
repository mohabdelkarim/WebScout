const PHRASES = /page not found|404 not found|σελίδα δεν βρέθηκε|η σελίδα δεν υπάρχει/i;
// A title or heading that is nothing but the error.
const BARE_HEADING = /^\s*(404|not found|δεν βρέθηκε)(\s*error)?\s*[!.]?\s*$|^\s*404\b/i;

function looksMissing({ title = '', h1 = '', bodyText = '' }) {
  if ([title, h1].some((t) => PHRASES.test(t) || BARE_HEADING.test(t))) return true;
  // In body text alone the phrase only counts when the page has little else.
  return bodyText.trim().length < 300 && PHRASES.test(bodyText);
}

/**
 * @param {{ status?: number, title?: string, h1?: string, bodyText?: string, height?: number }} page
 */
export function checkSoft404(page) {
  /** @type {Array<{ id: string, severity: string, message: string }>} */
  const findings = [];
  const status = page.status || 0;

  if (status >= 400) {
    findings.push({
      id: 'http_error',
      severity: 'P0',
      message: `HTTP ${status}`,
    });
    return findings;
  }

  if (status === 200 && looksMissing(page)) {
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
