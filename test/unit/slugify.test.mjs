import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../../src/slugify.mjs';
import { normalizeSameOrigin } from '../../src/crawl.mjs';

test('slugify turns path into filename-safe string', () => {
  assert.equal(slugify('https://example.com/'), 'root');
  assert.equal(slugify('https://example.com/about/us'), 'about_us');
  assert.match(slugify('https://example.com/x?a=1&b=2'), /^x__/);
});

test('normalizeSameOrigin keeps same host and drops junk', () => {
  const origin = 'https://example.com';
  assert.equal(normalizeSameOrigin('https://example.com/a/', origin), 'https://example.com/a');
  assert.equal(normalizeSameOrigin('https://other.com/a', origin), null);
  assert.equal(normalizeSameOrigin('https://example.com/api/x', origin), null);
});
