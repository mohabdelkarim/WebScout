import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../../src/config.mjs';

test('parseArgs requires a URL', () => {
  assert.throws(() => parseArgs([]), /needs a URL/);
});

test('parseArgs sets defaults', () => {
  const c = parseArgs(['https://example.com', '--i-own-this']);
  assert.equal(c.url, 'https://example.com');
  assert.equal(c.crawl, false);
  assert.equal(c.maxPages, 25);
  assert.equal(c.iOwnThis, true);
  assert.match(c.outDir, /example\.com/);
});

test('parseArgs accepts crawl options', () => {
  const c = parseArgs([
    'https://example.com/path',
    '--crawl',
    '--max-pages',
    '10',
    '--mobile',
    '--delay-ms',
    '100',
    '--out',
    './tmp_out',
  ]);
  assert.equal(c.crawl, true);
  assert.equal(c.maxPages, 10);
  assert.equal(c.mobile, true);
  assert.equal(c.delayMs, 100);
  assert.match(c.outDir, /tmp_out$/);
});

test('parseArgs --pages enables crawl and sitemap', () => {
  const c = parseArgs(['https://example.com', '--pages', '20']);
  assert.equal(c.crawl, true);
  assert.equal(c.maxPages, 20);
  assert.equal(c.useSitemap, true);
  assert.equal(c.smart, true);
});

test('parseArgs --all caps at 200 and enables fast', () => {
  const c = parseArgs(['https://example.com', '--all']);
  assert.equal(c.crawl, true);
  assert.equal(c.maxPages, 200);
  assert.equal(c.fast, true);
  assert.equal(c.delayMs, 0);
});

test('parseArgs --fresh and --resume flags', () => {
  const c = parseArgs(['https://example.com', '--fresh', '--resume']);
  assert.equal(c.fresh, true);
  assert.equal(c.resume, true);
});

test('parseArgs --include expands relative paths', () => {
  const c = parseArgs([
    'https://example.com',
    '--include',
    '/about,/contact',
  ]);
  assert.deepEqual(c.include, [
    'https://example.com/about',
    'https://example.com/contact',
  ]);
});
