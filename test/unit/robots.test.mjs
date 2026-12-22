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
  const rules = [{ allow: false, path: '/private' }];
  assert.equal(isPathDisallowed('/private/x', rules), true);
  assert.equal(isPathDisallowed('/public', rules), false);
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

test('Allow overrides a shorter Disallow', () => {
  const { rules } = parseRobots('User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php');
  assert.equal(isPathDisallowed('/wp-admin/admin-ajax.php', rules), false);
  assert.equal(isPathDisallowed('/wp-admin/options.php', rules), true);
});

test('supports * and $ wildcards', () => {
  const { rules } = parseRobots('User-agent: *\nDisallow: /*/feed/\nDisallow: /*.php$');
  assert.equal(isPathDisallowed('/shop/x/feed/', rules), true);
  assert.equal(isPathDisallowed('/a/index.php', rules), true);
  assert.equal(isPathDisallowed('/a/index.php?x=1', rules), false);
});

test('consecutive user-agent lines share one group', () => {
  const { rules } = parseRobots('User-agent: *\nUser-agent: Bingbot\nDisallow: /secret');
  assert.equal(isPathDisallowed('/secret', rules), true);
});

test('a group naming WebScout replaces the * group', () => {
  const { rules } = parseRobots('User-agent: *\nDisallow: /a\n\nUser-agent: WebScout\nDisallow: /b');
  assert.equal(isPathDisallowed('/a', rules), false);
  assert.equal(isPathDisallowed('/b', rules), true);
});

test('assertConsent treats IPv6 loopback as local', () => {
  assert.doesNotThrow(() => assertConsent({ url: 'http://[::1]:8080/', iOwnThis: false }));
});
