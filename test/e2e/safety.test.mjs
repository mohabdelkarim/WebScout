import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditSite, page } from '../helpers/site.mjs';

test('never clicks buttons that are not cookie-consent controls', async () => {
  const buttons = ['Close account', 'Accept order', 'Skip payment', 'Try again', 'Accept']
    .map((label) => `<button onclick="fetch('/clicked')">${label}</button>`)
    .join('');
  const run = await auditSite({ '/': page('Account page for the user', buttons) });
  assert.deepEqual(run.requests.filter((r) => r === '/clicked'), []);
});

test('rejects cookies through a known consent control', async () => {
  const banner = `<div id="onetrust-banner-sdk">
    <button id="onetrust-accept-btn-handler" onclick="fetch('/accepted')">Accept</button>
    <button id="onetrust-reject-all-handler" onclick="fetch('/rejected')">Reject</button>
  </div>`;
  const run = await auditSite({ '/': page('Home page with a banner', banner) });
  assert.ok(run.requests.includes('/rejected'));
  assert.ok(!run.requests.includes('/accepted'));
});
