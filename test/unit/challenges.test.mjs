import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectChallengeFromHtml } from '../../src/challenges.mjs';

test('detects recaptcha', () => {
  const r = detectChallengeFromHtml('<div class="g-recaptcha" data-sitekey="x"></div>');
  assert.equal(r?.kind, 'BLOCKED_BY_CHALLENGE');
});

test('detects cloudflare challenge title', () => {
  const r = detectChallengeFromHtml('<html></html>', { title: 'Just a moment...' });
  assert.equal(r?.kind, 'BLOCKED_BY_CHALLENGE');
});

test('detects auth redirect', () => {
  const r = detectChallengeFromHtml('<html></html>', {
    requestedUrl: 'https://example.com/settings',
    finalUrl: 'https://example.com/login?next=/settings',
  });
  assert.equal(r?.kind, 'AUTH_GATED');
});

test('clean page returns null', () => {
  const r = detectChallengeFromHtml('<html><title>Home</title><body>Hello</body></html>', {
    title: 'Home',
    requestedUrl: 'https://example.com/',
    finalUrl: 'https://example.com/',
    status: 200,
  });
  assert.equal(r, null);
});
