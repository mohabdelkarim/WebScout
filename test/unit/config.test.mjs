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
