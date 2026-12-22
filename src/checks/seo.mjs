/**
 * @typedef {{ id: string, severity: 'P0'|'P1'|'P2', message: string }} Finding
 */

/**
 * Basic on-page SEO, judged from facts read out of the rendered DOM.
 * @param {{ title?: string, description?: string, h1Count?: number, hasCanonical?: boolean, hasOgTitle?: boolean }} page
 * @returns {Finding[]}
 */
export function checkSeo(page) {
  /** @type {Finding[]} */
  const findings = [];
  const title = (page.title || '').trim();

  if (!title) {
    findings.push({ id: 'seo_title_missing', severity: 'P0', message: 'Missing document title' });
  } else if (title.length < 15) {
    findings.push({
      id: 'seo_title_short',
      severity: 'P1',
      message: `Title is short (${title.length} chars): "${title}"`,
    });
  } else if (title.length > 65) {
    findings.push({
      id: 'seo_title_long',
      severity: 'P2',
      message: `Title is long (${title.length} chars)`,
    });
  }

  if (!page.description) {
    findings.push({ id: 'seo_desc_missing', severity: 'P1', message: 'Missing meta description' });
  }
  if (!page.h1Count) {
    findings.push({ id: 'seo_h1_missing', severity: 'P1', message: 'No H1 found' });
  } else if (page.h1Count > 1) {
    findings.push({ id: 'seo_h1_multiple', severity: 'P2', message: `Found ${page.h1Count} H1 tags` });
  }
  if (!page.hasCanonical) {
    findings.push({ id: 'seo_canonical_missing', severity: 'P2', message: 'No canonical link' });
  }
  if (!page.hasOgTitle) {
    findings.push({ id: 'seo_og_missing', severity: 'P2', message: 'Missing Open Graph title' });
  }
  return findings;
}

/**
 * @param {Array<{ url: string, title?: string }>} pages
 * @returns {Array<Finding & { urls: string[] }>}
 */
export function checkDuplicateTitles(pages) {
  /** @type {Map<string, string[]>} */
  const byTitle = new Map();
  for (const p of pages) {
    const t = (p.title || '').trim().toLowerCase();
    if (!t) continue;
    byTitle.set(t, [...(byTitle.get(t) || []), p.url]);
  }
  return [...byTitle]
    .filter(([, urls]) => urls.length > 1)
    .map(([title, urls]) => ({
      id: 'seo_title_duplicate',
      severity: /** @type {const} */ ('P1'),
      message: `Duplicate title "${title}" on ${urls.length} pages`,
      urls,
    }));
}
