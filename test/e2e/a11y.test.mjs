import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditSite, page } from '../helpers/site.mjs';

const broken = page('Page with an unlabelled image and field', '<img src="/x.png"><input type="text">');

test('reports accessibility violations found by axe', async () => {
  const run = await auditSite({ '/': broken });
  assert.ok(run.ids.includes('a11y_image-alt'));
  assert.ok(run.ids.includes('a11y_label'));
});

test('--no-a11y skips the accessibility pass', async () => {
  const run = await auditSite({ '/': broken }, ['--no-a11y']);
  assert.ok(!run.ids.some((id) => id.startsWith('a11y_')));
});

test('runs on pages with a strict Content-Security-Policy', async () => {
  const run = await auditSite({
    '/': { headers: { 'content-security-policy': "default-src 'none'" }, body: broken },
  });
  assert.ok(run.ids.includes('a11y_image-alt'));
});
