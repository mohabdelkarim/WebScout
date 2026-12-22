import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../../src/slugify.mjs';
import { normalizeSameOrigin, linkScore, parseSitemapUrls, createCrawlQueue } from '../../src/crawl.mjs';

test('slugify turns path into filename-safe string', () => {
  assert.equal(slugify('https://example.com/'), 'root');
  assert.equal(slugify('https://example.com/about/us'), 'about_us');
  assert.match(slugify('https://example.com/x?a=1&b=2'), /^x__/);
});

test('normalizeSameOrigin keeps same host and drops junk', () => {
  const origin = 'https://example.com';
  assert.equal(normalizeSameOrigin('https://example.com/a/#x', origin), 'https://example.com/a/');
  assert.equal(normalizeSameOrigin('https://other.com/a', origin), null);
  assert.equal(normalizeSameOrigin('https://example.com/api/x', origin), null);
  assert.equal(normalizeSameOrigin('https://example.com/a.pdf', origin), null);
});

test('linkScore prefers home and nav-like paths over deep query urls', () => {
  assert.ok(linkScore('https://example.com/') > linkScore('https://example.com/a/b/c/d?x=1'));
  assert.ok(linkScore('https://example.com/about') > linkScore('https://example.com/cart'));
});

test('parseSitemapUrls extracts same-origin locs', () => {
  const xml = `<?xml version="1.0"?><urlset>
    <url><loc>https://example.com/about</loc></url>
    <url><loc>https://other.com/x</loc></url>
  </urlset>`;
  assert.deepEqual(parseSitemapUrls(xml, 'https://example.com'), [
    'https://example.com/about',
  ]);
});

test('createCrawlQueue smart order surfaces higher scores first', () => {
  const q = createCrawlQueue('https://example.com/', { maxPages: 10, smart: true });
  q.enqueueLinks([
    'https://example.com/a/b/c/d?x=1',
    'https://example.com/about',
  ]);
  assert.equal(q.next(), 'https://example.com/');
  assert.equal(q.next(), 'https://example.com/about');
});
