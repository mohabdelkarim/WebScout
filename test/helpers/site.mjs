import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runAudit } from '../../src/audit.mjs';
import { parseArgs } from '../../src/config.mjs';

export function page(title, body = '', head = '') {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>${title}</title>
<meta name="description" content="Test page description">${head}</head>
<body><main><h1>${title}</h1>${body}</main></body></html>`;
}

/**
 * In-memory site. A route is an HTML string or { status, headers, body, delayMs }.
 * Routes can be changed between runs.
 */
export async function startSite(routes) {
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push(req.url);
    const route = routes[req.url.split('?')[0]];
    if (route === undefined) {
      res.writeHead(404);
      res.end('missing');
      return;
    }
    const r = typeof route === 'string' ? { body: route } : route;
    setTimeout(() => {
      res.writeHead(r.status || 200, { 'content-type': 'text/html; charset=utf-8', ...r.headers });
      res.end(r.body || '');
    }, r.delayMs || 0);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    routes,
    requests,
    port,
    url: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  };
}

export function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'webscout-'));
}

export async function audit(url, outDir, flags = []) {
  const config = parseArgs([url, '--fast', '--out', outDir, ...flags]);
  const code = await runAudit(config);
  const report = JSON.parse(fs.readFileSync(path.join(outDir, 'report.json'), 'utf8'));
  return { code, report, ids: report.findings.map((f) => f.id) };
}

/** One-shot audit of a throwaway site. */
export async function auditSite(routes, flags = [], start = '/') {
  const site = await startSite(routes);
  const outDir = tempDir();
  try {
    const run = await audit(site.url + start, outDir, flags);
    return { ...run, requests: site.requests };
  } finally {
    await site.close();
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}
