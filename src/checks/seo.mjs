/**
 * @param {{ title?: string, html?: string, url?: string, h1?: string }} page
 * @returns {Array<{ id: string, severity: string, message: string }>}
 */
export function checkSeo(page) {
  /** @type {Array<{ id: string, severity: string, message: string }>} */
  const findings = [];
  const title = page.title || '';
  const html = page.html || '';

  if (!title.trim()) {
    findings.push({ id: 'seo_title_missing', severity: 'P0', message: 'Missing document title' });
  } else if (title.trim().length < 15) {
    findings.push({
      id: 'seo_title_short',
      severity: 'P1',
      message: `Title is short (${title.trim().length} chars): "${title.trim()}"`,
    });
  } else if (title.trim().length > 65) {
    findings.push({
      id: 'seo_title_long',
      severity: 'P2',
      message: `Title is long (${title.trim().length} chars)`,
    });
  }

  const desc = html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i);
  if (!desc || !desc[1].trim()) {
    findings.push({ id: 'seo_desc_missing', severity: 'P1', message: 'Missing meta description' });
  }

  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  const hasDomH1 = Boolean((page.h1 || '').trim());
  if (h1s.length === 0 && !hasDomH1) {
    findings.push({ id: 'seo_h1_missing', severity: 'P1', message: 'No H1 found' });
  } else if (h1s.length > 1) {
    findings.push({ id: 'seo_h1_multiple', severity: 'P2', message: `Found ${h1s.length} H1 tags` });
  }

  if (!/rel=["']canonical["']/i.test(html)) {
    findings.push({ id: 'seo_canonical_missing', severity: 'P2', message: 'No canonical link' });
  }

  if (!/property=["']og:title["']/i.test(html)) {
    findings.push({ id: 'seo_og_missing', severity: 'P2', message: 'Missing Open Graph title' });
  }

  return findings;
}

/**
 * @param {Array<{ url: string, title?: string }>} pages
 */
export function checkDuplicateTitles(pages) {
  /** @type {Map<string, string[]>} */
  const map = new Map();
  for (const p of pages) {
    const t = (p.title || '').trim().toLowerCase();
    if (!t) continue;
    if (!map.has(t)) map.set(t, []);
    map.get(t).push(p.url);
  }
  /** @type {Array<{ id: string, severity: string, message: string }>} */
  const findings = [];
  for (const [title, urls] of map) {
    if (urls.length > 1) {
      findings.push({
        id: 'seo_title_duplicate',
        severity: 'P1',
        message: `Duplicate title "${title}" on ${urls.length} pages`,
      });
    }
  }
  return findings;
}
