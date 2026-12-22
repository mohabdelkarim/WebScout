/**
 * @param {string} pageUrl
 */
function isLocalUrl(pageUrl) {
  try {
    const host = new URL(pageUrl).hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  } catch {
    return false;
  }
}

/**
 * @param {Record<string, string>} headers
 * @param {string} pageUrl
 */
export function checkSecurityHeaders(headers, pageUrl) {
  /** @type {Array<{ id: string, severity: string, message: string }>} */
  const findings = [];
  const h = Object.fromEntries(
    Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v]),
  );
  const local = isLocalUrl(pageUrl);

  let isHttps = false;
  try {
    isHttps = new URL(pageUrl).protocol === 'https:';
  } catch {
    // ignore
  }

  // Local fixture servers are not expected to ship production headers.
  const sev = local ? 'P2' : 'P1';

  if (!isHttps && !local) {
    findings.push({ id: 'sec_https', severity: 'P0', message: 'Page is not served over HTTPS' });
  }

  if (isHttps && !h['strict-transport-security']) {
    findings.push({ id: 'sec_hsts', severity: sev, message: 'Missing Strict-Transport-Security' });
  }
  if (!h['content-security-policy']) {
    findings.push({ id: 'sec_csp', severity: sev, message: 'Missing Content-Security-Policy' });
  }
  if (!h['x-frame-options'] && !(h['content-security-policy'] || '').toLowerCase().includes('frame-ancestors')) {
    findings.push({ id: 'sec_xfo', severity: sev, message: 'Missing X-Frame-Options (and no CSP frame-ancestors)' });
  }
  if (!h['referrer-policy']) {
    findings.push({ id: 'sec_referrer', severity: 'P2', message: 'Missing Referrer-Policy' });
  }
  if (h['access-control-allow-origin'] === '*') {
    findings.push({
      id: 'sec_cors_star',
      severity: local ? 'P2' : 'P1',
      message: 'Access-Control-Allow-Origin is *',
    });
  }

  return findings;
}
