import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { audit, page, startSite, tempDir } from '../helpers/site.mjs';

async function withSite(routes, run) {
  const site = await startSite(routes);
  const outDir = tempDir();
  try {
    await run(site, outDir);
  } finally {
    await site.close();
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

const links = [...'abcd'].map((k) => `<a href="/${k}">${k}</a>`).join('');
const shop = () => ({
  '/': page('Home page of the site', links),
  ...Object.fromEntries([...'abcd'].map((k) => [`/${k}`, page(`Subpage number ${k}`)])),
});

/** Make a finished run look like one that was killed midway. */
function markInterrupted(outDir) {
  const file = path.join(outDir, 'report.json');
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify({ ...report, incomplete: true }));
}

test('re-running a finished audit reports the current state of the site', () =>
  withSite({ '/': page('Broken page long title', '<p>x</p>') }, async (site, outDir) => {
    await audit(`${site.url}/`, outDir);
    site.routes['/'] = page('Fixed page long title', '<p>x</p>');
    const { report } = await audit(`${site.url}/`, outDir);
    assert.equal(report.pages.length, 1);
    assert.equal(report.pages[0].title, 'Fixed page long title');
  }));

test('an interrupted crawl continues from its saved queue', () =>
  withSite(shop(), async (site, outDir) => {
    await audit(`${site.url}/`, outDir, ['--pages', '2']);
    markInterrupted(outDir);
    const { report } = await audit(`${site.url}/`, outDir, ['--pages', '5']);
    assert.equal(report.pages.length, 5);
    assert.equal(new Set(report.pages.map((p) => p.url)).size, 5);
  }));

test('a page that failed before is retried and no longer fails the run', () =>
  withSite({ '/': page('Home page of the site', links) }, async (site, outDir) => {
    Object.assign(site.routes, shop());
    await audit(`${site.url}/`, outDir, ['--pages', '2']);
    const file = path.join(outDir, 'report.json');
    const report = JSON.parse(fs.readFileSync(file, 'utf8'));
    const failed = report.pages[1];
    report.pages[1] = { name: failed.name, url: failed.url, error: 'Timeout' };
    report.findings.push({ id: 'page_error', severity: 'P0', message: 'Timeout', url: failed.url });
    fs.writeFileSync(file, JSON.stringify({ ...report, incomplete: true }));
    fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(report.pages));

    const run = await audit(`${site.url}/`, outDir, ['--pages', '2']);
    assert.ok(!run.ids.includes('page_error'));
    assert.notEqual(run.code, 2);
  }));

test('refuses to mix two sites in one output folder', () =>
  withSite(shop(), async (site, outDir) => {
    await audit(`${site.url}/`, outDir);
    await assert.rejects(audit(`http://localhost:${site.port}/`, outDir), /--fresh/);
  }));
