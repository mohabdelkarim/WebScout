import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judgeRedirect } from '../../src/page_audit.mjs';

test('a page redirected within the same site is kept', () => {
  assert.deepEqual(judgeRedirect('https://a.com/x', 'https://www.a.com/y'), { sameSite: true, downgrade: false });
});

test('an https page redirected to http is flagged', () => {
  assert.deepEqual(judgeRedirect('https://a.com/x', 'http://a.com/x/'), { sameSite: true, downgrade: true });
});

test('a redirect to another host is not the same site', () => {
  assert.equal(judgeRedirect('https://a.com/x', 'https://b.com/x').sameSite, false);
});
