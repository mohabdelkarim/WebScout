/**
 * @param {{ hasViewportMeta?: boolean, html?: string }} page
 */
export function checkUx(page) {
  /** @type {Array<{ id: string, severity: string, message: string }>} */
  const findings = [];
  if (page.hasViewportMeta === false) {
    findings.push({
      id: 'ux_viewport',
      severity: 'P1',
      message: 'Missing meta viewport (mobile layout risk)',
    });
  }

  const html = page.html || '';
  const cookieHints = (html.match(/cookie|gdpr|consent/gi) || []).length;
  if (cookieHints > 12) {
    findings.push({
      id: 'ux_cookie_heavy',
      severity: 'P2',
      message: 'Page markup looks heavy on cookie/consent UI',
    });
  }

  return findings;
}
