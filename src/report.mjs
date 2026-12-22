import fs from 'fs';
import path from 'path';

/**
 * @param {import('./types.mjs').AuditResult} result
 * @param {string} outDir
 * @param {{ incomplete?: boolean }} [opts]
 */
export function writeReports(result, outDir, opts = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'report.json');
  const mdPath = path.join(outDir, 'report.md');
  const indexPath = path.join(outDir, 'index.json');

  const payload = { ...result };
  if (opts.incomplete) payload.incomplete = true;
  else if ('incomplete' in payload) delete payload.incomplete;

  fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.writeFileSync(indexPath, JSON.stringify(payload.pages || [], null, 2), 'utf8');
  fs.writeFileSync(mdPath, renderMarkdown(payload), 'utf8');

  return { jsonPath, mdPath, indexPath };
}

/**
 * @param {import('./types.mjs').AuditResult} result
 */
export function renderMarkdown(result) {
  const findings = result.findings || [];
  const p0 = findings.filter((f) => f.severity === 'P0');
  const p1 = findings.filter((f) => f.severity === 'P1');
  const p2 = findings.filter((f) => f.severity === 'P2');

  const lines = [];
  lines.push(`# WebScout audit`);
  lines.push('');
  lines.push(`Target: ${result.url}`);
  lines.push(`Date: ${result.startedAt}`);
  lines.push(`Pages checked: ${(result.pages || []).length}`);
  if (result.incomplete) {
    lines.push('');
    lines.push(
      '_Run in progress or interrupted. Re-run with the same `--out` to resume (or `--fresh` to start over)._',
    );
  }
  lines.push('');
  lines.push('## Executive summary');
  lines.push('');
  if (!findings.length) {
    lines.push('No automated findings. Still review screenshots by hand.');
  } else {
    lines.push(
      `Found ${p0.length} P0, ${p1.length} P1, ${p2.length} P2 issue(s). Screenshots are under \`pages/\`.`,
    );
  }
  lines.push('');

  const blocked = (result.pages || []).filter((p) => p.blocked);
  if (blocked.length) {
    lines.push('## Blocked or gated pages');
    lines.push('');
    for (const p of blocked) {
      lines.push(`- ${p.url} — ${p.blocked?.kind}: ${p.blocked?.reason}`);
    }
    lines.push('');
  }

  lines.push('## Findings');
  lines.push('');
  if (!findings.length) {
    lines.push('_None_');
  } else {
    for (const sev of ['P0', 'P1', 'P2']) {
      const group = findings.filter((f) => f.severity === sev);
      if (!group.length) continue;
      lines.push(`### ${sev}`);
      lines.push('');
      for (const f of group) {
        const where = f.url ? ` (${f.url})` : '';
        lines.push(`- **${f.id}**${where}: ${f.message}`);
      }
      lines.push('');
    }
  }

  lines.push('## Pages');
  lines.push('');
  for (const p of result.pages || []) {
    const status = p.blocked ? `blocked:${p.blocked.kind}` : `HTTP ${p.status || '?'}`;
    lines.push(`- \`${p.name}\` ${p.url} — ${status} — title: ${p.title || '(none)'}`);
  }
  lines.push('');
  lines.push('## Notes');
  lines.push('');
  lines.push('WebScout does not bypass CAPTCHAs or login walls. See `docs/LEGAL.md`.');
  lines.push('');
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
