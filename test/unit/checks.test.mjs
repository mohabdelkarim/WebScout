import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSeo } from '../../src/checks/seo.mjs';
import { checkSecurityHeaders } from '../../src/checks/headers.mjs';
import { checkSoft404 } from '../../src/checks/soft_404.mjs';

test('checkSeo flags missing title and description', () => {
  const f = checkSeo({ title: '', html: '<html><body><p>Hi</p></body></html>' });
  assert.ok(f.some((x) => x.id === 'seo_title_missing'));
  assert.ok(f.some((x) => x.id === 'seo_desc_missing'));
});

test('checkSecurityHeaders flags missing CSP on https', () => {
  const f = checkSecurityHeaders({}, 'https://example.com/');
  assert.ok(f.some((x) => x.id === 'sec_csp'));
});

test('checkSoft404 catches greek not-found copy', () => {
  const f = checkSoft404({
    status: 200,
    title: 'Taskbro',
    h1: 'Σελίδα δεν βρέθηκε',
    bodyText: 'Σελίδα δεν βρέθηκε',
    height: 800,
  });
  assert.ok(f.some((x) => x.id === 'soft_404'));
});

test('checkSoft404 ignores an article that merely mentions "not found"', () => {
  const f = checkSoft404({
    status: 200,
    title: 'How to fix a DNS error',
    h1: 'How to fix a DNS error',
    bodyText: 'Guide: what to do when a host is not found by your resolver.',
    height: 900,
  });
  assert.ok(!f.some((x) => x.id === 'soft_404'));
});

test('checkSoft404 catches common not-found headings', () => {
  for (const h1 of ['404', 'Not Found', 'Page not found', 'Η σελίδα δεν βρέθηκε']) {
    const f = checkSoft404({ status: 200, title: 'Shop', h1, bodyText: h1, height: 900 });
    assert.ok(f.some((x) => x.id === 'soft_404'), h1);
  }
});
