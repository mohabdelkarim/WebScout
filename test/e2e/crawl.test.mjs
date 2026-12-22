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

test('an audit that could not check any page does not pass', async () => {
  const run = await auditSite({
    '/robots.txt': { headers: { 'content-type': 'text/plain' }, body: 'User-agent: *\nDisallow: /' },
    '/': page('Home page of the site'),
  });
  assert.equal(run.code, 2);
  assert.ok(run.ids.includes('nothing_audited'));
});

test('follows a start-URL redirect to the same host on another origin', async () => {
  const target = await startSite({ '/': page('Home page of the site', nav), ...sub });
  try {
    const run = await auditSite({ '/': { status: 301, headers: { location: `${target.url}/` } } }, [
      '--pages',
      '3',
    ]);
    assert.equal(run.report.pages.length, 3);
  } finally {
    await target.close();
  }
});

test('refuses a start URL that redirects to a different host', async () => {
  const target = await startSite({ '/': page('Somebody else') });
  const source = await startSite({
    '/': { status: 302, headers: { location: `http://localhost:${target.port}/` } },
  });
  try {
    await assert.rejects(audit(`${source.url}/`, tempDir()), /different site/);
    assert.deepEqual(target.requests.filter((r) => r !== '/'), []);
  } finally {
    await source.close();
    await target.close();
  }
});

test('captures a page whose Greek path is very long', async () => {
  const path = `/${encodeURIComponent('ανταλλακτικά-και-εξαρτήματα-για-αντλίες-πισίνας-υψηλής-απόδοσης')}`;
  const run = await auditSite({ [path]: page('Greek product page') }, [], path);
  assert.ok(!run.ids.includes('page_error'));
  assert.equal(run.report.pages[0].status, 200);
});

test('keeps the trailing slash of the requested URL', async () => {
  const run = await auditSite({ '/shop/': page('Shop page title is ok') }, [], '/shop/');
  assert.equal(run.report.pages[0].status, 200);
});

test('does not record a page reached by redirecting into a disallowed path', async () => {
  const run = await auditSite(
    {
      '/robots.txt': { headers: { 'content-type': 'text/plain' }, body: 'User-agent: *\nDisallow: /private' },
      '/': page('Home page of the site', '<a href="/go">go</a>'),
      '/go': { status: 302, headers: { location: '/private/x' } },
      '/private/x': page('Private page title here'),
    },
    ['--pages', '3'],
  );
  assert.ok(!run.report.pages.some((p) => p.finalUrl.includes('/private/')));
});

test('reports a start page that redirects to the login screen as gated', async () => {
  const run = await auditSite(
    { '/secure': { status: 302, headers: { location: '/login' } }, '/login': page('Sign in to continue') },
    [],
    '/secure',
  );
  assert.ok(run.ids.includes('AUTH_GATED'));
  assert.equal(run.code, 2);
});

test('an error page is reported as an error, without SEO noise', async () => {
  const run = await auditSite({ '/': { status: 500, body: '<h1>Oops</h1>' } });
  assert.ok(run.ids.includes('http_error'));
  assert.ok(!run.ids.some((id) => id.startsWith('seo_') || id.startsWith('a11y_')));
});

test('waits for a splash screen to clear before reading the page', async () => {
  const splash = `<div id="splash" style="position:fixed;inset:0;background:#fff;pointer-events:none">Loading</div>
    <script>setTimeout(() => {
      document.getElementById('splash').remove();
      document.title = 'The application has loaded';
    }, 2500)</script>`;
  const run = await auditSite({ '/': page('Booting', splash) });
  assert.equal(run.report.pages[0].title, 'The application has loaded');
});

test('fast mode waits for a page that renders its content late', async () => {
  const late = `<!doctype html><html lang="en"><head><title>Client rendered application</title></head><body>
    <script>setTimeout(() => (document.body.innerHTML = '<main><h1>Ready</h1></main>'), 2500)</script></body></html>`;
  const run = await auditSite({ '/': late });
  assert.ok(!run.ids.includes('seo_h1_missing'));
});

test('two URLs that redirect to the same page are recorded once', async () => {
  const run = await auditSite(
    {
      '/': page('Home page of the site', '<a href="/old-a">a</a><a href="/old-b">b</a>'),
      '/old-a': { status: 301, headers: { location: '/new' } },
      '/old-b': { status: 301, headers: { location: '/new' } },
      '/new': page('The one real page here'),
    },
    ['--all'],
  );
  assert.equal(run.report.pages.length, 2);
});

test('waits for skeleton placeholders to be replaced by content', async () => {
  const body = `<!doctype html><html lang="en"><head><title>Profile of a registered user</title></head><body>
    <nav>Menu</nav><div data-slot="skeleton" style="width:200px;height:40px;background:#eee"></div>
    <script>setTimeout(() => (document.body.innerHTML = '<main><h1>Maria</h1></main>'), 3000)</script></body></html>`;
  const run = await auditSite({ '/': body });
  assert.ok(!run.ids.includes('seo_h1_missing'));
});

test('fast mode waits for content that arrives from the network', async () => {
  const body = `<!doctype html><html lang="en"><head><title>Page filled from an API call</title></head><body>
    <nav>Menu</nav><script>fetch('/data').then(() => (document.body.innerHTML = '<main><h1>Loaded</h1></main>'))</script></body></html>`;
  const run = await auditSite({ '/': body, '/data': { delayMs: 2000, body: 'ok' } });
  assert.ok(!run.ids.includes('seo_h1_missing'));
});
