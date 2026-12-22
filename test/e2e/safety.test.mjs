import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { auditSite, page, startSite, tempDir } from '../helpers/site.mjs';
import { clearPageChrome } from '../../src/dismiss.mjs';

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

test('hides an unknown cookie banner without clicking it', async () => {
  const banner = `<div style="position:fixed;bottom:0;left:0;right:0;height:200px">
    <p>We use cookies</p><button onclick="fetch('/clicked')">Accept</button></div>`;
  const site = await startSite({ '/': page('Home page with own banner', banner) });
  const outDir = tempDir();
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage();
    await tab.goto(site.url);
    await clearPageChrome(tab);
    assert.equal(await tab.getByText('We use cookies').isVisible(), false);
    assert.ok(!site.requests.includes('/clicked'));
  } finally {
    await browser.close();
    await site.close();
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('hides a full-screen welcome overlay without pressing Skip', async () => {
  const welcome = `<div style="position:fixed;inset:0;z-index:60;background:#000">
    <button onclick="fetch('/clicked')">Παράλειψη</button><p>Welcome to the app</p></div>`;
  const shell = `<div style="position:fixed;inset:0;z-index:60"><p>Real app shell</p><button>Menu</button></div>`;
  const site = await startSite({ '/a': page('Home page with welcome', welcome), '/b': page('App shell page', shell) });
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage();
    await tab.goto(`${site.url}/a`);
    await clearPageChrome(tab);
    assert.equal(await tab.getByText('Welcome to the app').isVisible(), false);
    await tab.goto(`${site.url}/b`);
    await clearPageChrome(tab);
    assert.equal(await tab.getByText('Real app shell').isVisible(), true);
    assert.ok(!site.requests.includes('/clicked'));
  } finally {
    await browser.close();
    await site.close();
  }
});
