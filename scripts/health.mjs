// Audits public practice sites and records what WebScout finds in docs/health.md.
// The file only changes when the results or the tool's engines change.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { runAudit } from '../src/audit.mjs';
import { parseArgs } from '../src/config.mjs';

// Sites published for people to practise crawling on.
const TARGETS = ['https://example.com/', 'https://books.toscrape.com/', 'https://quotes.toscrape.com/'];

// Depend on the network or third parties, so they would change from day to day.
const VOLATILE = new Set(['net_failed_requests', 'js_page_error']);

/**
 * @param {Array<{ url: string, pages: unknown[], findings: Array<{ id: string }> }>} reports
 * @param {Record<string, string>} versions
 */
export function renderHealth(reports, versions) {
  const lines = [
    '# Health check',
    '',
    'What WebScout currently finds on public practice sites. Updated automatically when it changes.',
    '',
    `Engines: ${Object.entries(versions).map(([name, v]) => `${name} ${v}`).join(', ')}`,
    '',
  ];
  for (const report of reports) {
    const counts = new Map();
    for (const f of report.findings) {
      if (!VOLATILE.has(f.id)) counts.set(f.id, (counts.get(f.id) || 0) + 1);
    }
    lines.push(`## ${report.url}`, '', `Pages: ${report.pages.length}`, '');
    lines.push('| Finding | Count |', '|---------|-------|');
    for (const [id, n] of [...counts].sort(([a], [b]) => a.localeCompare(b))) {
      lines.push(`| \`${id}\` | ${n} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

async function main() {
  const require = createRequire(import.meta.url);
  const reports = [];
  for (const url of TARGETS) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'webscout-health-'));
    await runAudit(parseArgs([url, '--i-own-this', '--pages', '8', '--fast', '--delay-ms', '500', '--out', out]));
    const report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8'));
    fs.rmSync(out, { recursive: true, force: true });
    // A site that is down or slow must not be recorded as a change in the tool.
    if (report.pages.some((p) => p.error || p.blocked)) {
      throw new Error(`Incomplete audit of ${url}; keeping the previous health check.`);
    }
    reports.push(report);
  }
  const versions = {
    playwright: require('playwright/package.json').version,
    'axe-core': require('axe-core/package.json').version,
  };
  fs.writeFileSync('docs/health.md', renderHealth(reports, versions));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
