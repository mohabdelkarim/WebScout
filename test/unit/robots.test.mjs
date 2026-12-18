import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRobots, isPathDisallowed, assertConsent } from '../../src/robots.mjs';

test('parseRobots reads star disallows and crawl-delay', () => {
  const r = parseRobots(`User-agent: *
Disallow: /private
Disallow: /tmp
Crawl-delay: 2

User-agent: Googlebot
Disallow: /
`);
  assert.deepEqual(r.disallows, ['/private', '/tmp']);
  assert.equal(r.crawlDelay, 2);
});

test('isPathDisallowed matches prefixes', () => {
  assert.equal(isPathDisallowed('/private/x', ['/private']), true);
  assert.equal(isPathDisallowed('/public', ['/private']), false);
});

test('assertConsent requires flag for remote hosts', () => {
  assert.throws(
    () => assertConsent({ url: 'https://example.com', iOwnThis: false }),
    /--i-own-this/,
  );
  assert.doesNotThrow(() =>
    assertConsent({ url: 'http://127.0.0.1:4173/', iOwnThis: false }),
  );
});
