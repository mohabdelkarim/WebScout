import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exitCodeFor, groupFindings, renderMarkdown } from '../../src/report.mjs';
import { renderHtml } from '../../src/report_html.mjs';

test('exitCodeFor prefers blocked over findings', () => {
  assert.equal(exitCodeFor([{ severity: 'P0' }], true), 2);
  assert.equal(exitCodeFor([{ severity: 'P1' }], false), 1);
  assert.equal(exitCodeFor([{ severity: 'P2' }], false), 0);
});

test('renderMarkdown includes target and findings', () => {
  const md = renderMarkdown({
    url: 'http://127.0.0.1/',
    startedAt: '2026-01-01',
    pages: [{ name: '01_root', url: 'http://127.0.0.1/', status: 200, title: 'Home' }],
    findings: [{ id: 'seo_title_missing', severity: 'P0', message: 'Missing title', url: 'http://127.0.0.1/' }],
  });
  assert.match(md, /WebScout audit/);
  assert.match(md, /seo_title_missing/);
});

const finding = (url) => ({ id: 'seo_desc_missing', severity: 'P1', message: 'Missing meta description', url });

test('groupFindings merges one problem across pages, worst severity first', () => {
  const groups = groupFindings([
    finding('http://a/1'),
    finding('http://a/2'),
    { id: 'http_error', severity: 'P0', message: 'HTTP 500', url: 'http://a/3' },
    { id: 'seo_title_duplicate', severity: 'P1', message: 'Duplicate title "x"', urls: ['http://a/1', 'http://a/2'] },
  ]);
  assert.deepEqual(groups.map((g) => g.id), ['http_error', 'seo_desc_missing', 'seo_title_duplicate']);
  assert.equal(groups[1].urls.length, 2);
  assert.equal(groups[2].urls.length, 2);
});

test('renderMarkdown lists a repeated problem once', () => {
  const md = renderMarkdown({
    url: 'http://a/',
    startedAt: '2026-01-01',
    pages: [],
    findings: [finding('http://a/1'), finding('http://a/2')],
  });
  assert.equal(md.match(/seo_desc_missing/g)?.length, 1);
  assert.match(md, /2 pages/);
});

test('renderHtml escapes everything that came from the audited site', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const html = renderHtml({
    url: 'http://a/',
    startedAt: '2026-01-01',
    pages: [{ name: '01_root', url: `http://a/${evil}`, status: 200, title: evil, files: [] }],
    findings: [{ id: 'js_page_error', severity: 'P1', message: evil, url: 'javascript:alert(1)' }],
  });
  assert.ok(!html.includes(evil));
  assert.ok(!/href="javascript:/i.test(html));
  assert.match(html, /&lt;img src=x/);
});
