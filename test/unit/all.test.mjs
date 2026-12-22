import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { parseArgs } from '../../src/config.mjs';
import { createCrawlQueue, fetchSitemapSeeds, normalizeSameOrigin } from '../../src/crawl.mjs';
import { renderHtml } from '../../src/report_html.mjs';

const origin = 'https://example.com';

test('--all has no page limit, --pages still sets one', () => {
  assert.equal(parseArgs([origin, '--all']).maxPages, Infinity);
  assert.equal(parseArgs([origin, '--all', '--pages', '30']).maxPages, 30);
  assert.equal(parseArgs([origin, '--pages', '30', '--all']).maxPages, 30);
});

test('an unlimited queue accepts every discovered page', () => {
  const q = createCrawlQueue(origin, { maxPages: Infinity });
  q.enqueueLinks(Array.from({ length: 1500 }, (_, i) => `${origin}/p/${i}`));
  assert.equal(q.pending().length, 1501);
});

test('endless query-string variants of one path are capped', () => {
  const q = createCrawlQueue(origin, { maxPages: Infinity });
  q.enqueueLinks(Array.from({ length: 500 }, (_, i) => `${origin}/calendar?day=${i}`));
  assert.ok(q.pending().length <= 101);
});

test('sorting, filtering and tracking parameters do not create new pages', () => {
  assert.equal(
    normalizeSameOrigin(`${origin}/shop/?orderby=price&filter_color=red&utm_source=x&min_price=2`, origin),
    `${origin}/shop/`,
  );
  assert.equal(normalizeSameOrigin(`${origin}/shop/?page=2`, origin), `${origin}/shop/?page=2`);
});

test('links that perform an action are never visited', () => {
  for (const path of ['/shop/?add-to-cart=5', '/cart/?remove_item=abc', '/wp-login.php?action=logout', '/logout']) {
    assert.equal(normalizeSameOrigin(origin + path, origin), null, path);
  }
});

test('reads every child of a sitemap index', async () => {
  const server = http.createServer((req, res) => {
    const base = `http://127.0.0.1:${server.address().port}`;
    const child = /^\/s(\d+)\.xml$/.exec(req.url || '');
    if (req.url === '/sitemap.xml') {
      const locs = Array.from({ length: 12 }, (_, i) => `<sitemap><loc>${base}/s${i}.xml</loc></sitemap>`);
      res.end(`<sitemapindex>${locs.join('')}</sitemapindex>`);
    } else if (child) res.end(`<urlset><url><loc>${base}/page-${child[1]}</loc></url></urlset>`);
    else res.writeHead(404).end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const found = await fetchSitemapSeeds(`http://127.0.0.1:${server.address().port}/`);
    assert.equal(found.length, 12);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('a very large report links thumbnails instead of embedding them', () => {
  const pages = Array.from({ length: 400 }, (_, i) => ({
    name: `${i}_p`, url: `${origin}/${i}`, status: 200, files: [`${i}_p_thumb.jpg`],
  }));
  const html = renderHtml({ url: origin, startedAt: 'x', pages, findings: [] }, { readImage: () => Buffer.from('x') });
  assert.ok(!html.includes('data:image'));
  assert.ok(html.includes('src="pages/399_p_thumb.jpg"'));
});

test('shop theme view switches and compare actions are not pages', () => {
  assert.equal(
    normalizeSameOrigin(`${origin}/shop/?per_row=3&filtering=1&shop_view=list`, origin),
    `${origin}/shop/`,
  );
  assert.equal(
    normalizeSameOrigin(`${origin}/compare/?action=yith-woocompare-add-product&id=4`, origin),
    null,
  );
});

test('compare and wishlist links for a product are not pages', () => {
  assert.equal(normalizeSameOrigin(`${origin}/compare/?product_id=29465`, origin), null);
  assert.equal(normalizeSameOrigin(`${origin}/wishlist/?add=4`, origin), null);
  assert.equal(normalizeSameOrigin(`${origin}/compare/`, origin), `${origin}/compare/`);
});
