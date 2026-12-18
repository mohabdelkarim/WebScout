import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exitCodeFor, renderMarkdown } from '../../src/report.mjs';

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
