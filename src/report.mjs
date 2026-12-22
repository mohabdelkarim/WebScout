import fs from 'node:fs';
import path from 'node:path';
import { renderHtml } from './report_html.mjs';

export const SEVERITIES = /** @type {const} */ (['P0', 'P1', 'P2']);

export const TITLES = {
  BLOCKED_BY_CHALLENGE: 'Blocked by a bot challenge',
  AUTH_GATED: 'Behind a login',
  RATE_LIMITED: 'Rate limited by the server',
  nothing_audited: 'No page could be checked',
  page_error: 'Page could not be captured',
  http_error: 'HTTP error status',
  soft_404: 'Soft 404 (not-found page served as 200)',
  thin_page: 'Very little content',
  seo_title_missing: 'Missing page title',
  seo_title_short: 'Page title too short',
  seo_title_long: 'Page title too long',
  seo_title_duplicate: 'Duplicate page titles',
  seo_desc_missing: 'Missing meta description',
  seo_h1_missing: 'Missing H1 heading',
  seo_h1_multiple: 'More than one H1 heading',
  seo_canonical_missing: 'Missing canonical link',
  seo_og_missing: 'Missing Open Graph title',
  sec_https: 'Not served over HTTPS',
  sec_https_downgrade: 'Redirects from HTTPS to HTTP',
  sec_hsts: 'Missing HSTS header',
  sec_csp: 'Missing Content-Security-Policy',
  sec_xfo: 'Can be framed by other sites',
  sec_referrer: 'Missing Referrer-Policy',
  sec_cors_star: 'CORS open to every origin',
  ux_viewport: 'Missing meta viewport',
  js_page_error: 'JavaScript errors',
  net_failed_requests: 'Failed network requests',
};

/**
 * One entry per kind of problem, worst first, with every page it appears on.
 * @param {import('./types.mjs').Finding[]} findings
 */
export function groupFindings(findings) {
  /** @type {Map<string, { id: string, severity: import('./types.mjs').Severity, title: string, urls: string[], items: Array<{ url: string, message: string }> }>} */
  const groups = new Map();
  for (const f of findings) {
    const key = `${f.severity} ${f.id}`;
    const group = groups.get(key) || {
      id: f.id,
      severity: f.severity,
      title:
        TITLES[/** @type {keyof typeof TITLES} */ (f.id)] ||
        (f.id.startsWith('a11y_') ? `Accessibility: ${f.id.slice(5).replaceAll('-', ' ')}` : f.id),
      urls: [],
      items: [],
    };
    for (const url of f.urls || (f.url ? [f.url] : [])) {
      if (!group.urls.includes(url)) group.urls.push(url);
    }
    group.items.push({ url: f.url || '', message: f.message });
    groups.set(key, group);
  }
  const rank = (/** @type {import('./types.mjs').Severity} */ s) => SEVERITIES.indexOf(s);
  return [...groups.values()].sort(
    (a, b) => rank(a.severity) - rank(b.severity) || b.urls.length - a.urls.length,
  );
}

/** Never leave a half-written checkpoint behind if the run is killed. */
export function writeAtomic(/** @type {string} */ file, /** @type {string} */ text) {
  fs.writeFileSync(`${file}.tmp`, text, 'utf8');
  fs.renameSync(`${file}.tmp`, file);
}

/**
 * @param {import('./types.mjs').AuditResult} result
 * @param {string} outDir
 * @param {{ incomplete?: boolean }} [opts]
 */
export function writeReports(result, outDir, opts = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'report.json');
  const mdPath = path.join(outDir, 'report.md');
  const htmlPath = path.join(outDir, 'report.html');
  const indexPath = path.join(outDir, 'index.json');

  const payload = { ...result };
  if (opts.incomplete) payload.incomplete = true;
  else delete payload.incomplete;

  writeAtomic(jsonPath, JSON.stringify(payload, null, 2));
  writeAtomic(indexPath, JSON.stringify(payload.pages || [], null, 2));
  writeAtomic(mdPath, renderMarkdown(payload));
  // The HTML embeds every thumbnail, so it is written once, at the end.
  if (!opts.incomplete) {
    const readImage = (/** @type {string} */ file) => {
      const full = path.join(outDir, 'pages', file);
      return fs.existsSync(full) ? fs.readFileSync(full) : null;
    };
    fs.writeFileSync(htmlPath, renderHtml(payload, { readImage }), 'utf8');
  }

  return { jsonPath, mdPath, htmlPath, indexPath };
}

const count = (/** @type {number} */ n, /** @type {string} */ word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * @param {import('./types.mjs').AuditResult} result
 */
export function renderMarkdown(result) {
  const pages = result.pages || [];
  const groups = groupFindings(result.findings || []);
  const lines = [
    '# WebScout audit',
    '',
    `Target: ${result.url}`,
    `Date: ${result.startedAt}`,
    `Pages checked: ${pages.length}`,
  ];
  if (result.incomplete) {
    lines.push('', '_Run in progress or interrupted. Re-run with the same `--out` to resume (or `--fresh` to start over)._');
  }

  const per = SEVERITIES.map((s) => `${groups.filter((g) => g.severity === s).length} ${s}`);
  lines.push(
    '',
    '## Summary',
    '',
    groups.length
      ? `${count(groups.length, 'kind')} of issue: ${per.join(', ')}. Screenshots are under \`pages/\`.`
      : 'No automated findings. Still review screenshots by hand.',
    '',
  );

  for (const severity of SEVERITIES) {
    const inLevel = groups.filter((g) => g.severity === severity);
    if (!inLevel.length) continue;
    lines.push(`## ${severity}`, '');
    for (const g of inLevel) {
      lines.push(`### ${g.title} (\`${g.id}\`, ${count(g.urls.length, 'page')})`, '');
      const messages = [...new Set(g.items.map((i) => i.message))];
      if (messages.length === 1) lines.push(messages[0], '');
      for (const url of g.urls.slice(0, 20)) {
        const own = messages.length > 1 && g.items.find((i) => i.url === url);
        lines.push(`- ${url}${own ? `: ${own.message}` : ''}`);
      }
      if (g.urls.length > 20) lines.push(`- ...and ${g.urls.length - 20} more (see report.json)`);
      if (!g.urls.length) for (const m of messages.slice(1)) lines.push(`- ${m}`);
      lines.push('');
    }
  }

  lines.push('## Pages', '');
  for (const p of pages) {
    const status = p.blocked ? `blocked:${p.blocked.kind}` : p.error ? 'failed' : `HTTP ${p.status || '?'}`;
    lines.push(`- \`${p.name}\` ${p.url} — ${status} — title: ${p.title || '(none)'}`);
  }
  lines.push('', '## Notes', '', 'WebScout does not bypass CAPTCHAs or login walls. See `docs/LEGAL.md`.', '');
  return lines.join('\n');
}

/**
 * @param {Array<{ severity: string }>} findings
 * @param {boolean} hadBlock
 */
export function exitCodeFor(findings, hadBlock) {
  if (hadBlock) return 2;
  if (findings.some((f) => f.severity === 'P0' || f.severity === 'P1')) return 1;
  return 0;
}
