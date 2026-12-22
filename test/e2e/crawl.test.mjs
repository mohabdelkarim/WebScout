import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditSite, page, startSite, audit, tempDir } from '../helpers/site.mjs';

const nav = '<nav><a href="/a">a</a><a href="/b">b</a></nav>';
const sub = { '/a': page('Subpage number a'), '/b': page('Subpage number b') };

test('a contact form with reCAPTCHA is audited, not treated as a block', async () => {
  const head = '<script src="https://www.google.com/recaptcha/api.js"></script>';
  const run = await auditSite(
    { '/': page('Home with contact form', `${nav}<div class="g-recaptcha"></div>`, head), ...sub },
    ['--pages', '3'],
  );
  assert.ok(!run.ids.includes('BLOCKED_BY_CHALLENGE'));
  assert.equal(run.report.pages.length, 3);
});
