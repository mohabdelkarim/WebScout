import { groupFindings, SEVERITIES } from './report.mjs';

// Above this, inlining every thumbnail makes a file too heavy to open.
const MAX_EMBEDDED = 300;

const LABELS = { P0: 'Critical', P1: 'Important', P2: 'Minor' };

/** Everything from the audited site is untrusted and goes through here. */
function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c,
  );
}

function link(url) {
  if (!/^https?:\/\//i.test(url)) return esc(url);
  let text = url;
  try {
    text = decodeURI(url);
  } catch {
    // show it encoded
  }
  return `<a href="${esc(url)}" rel="noreferrer noopener">${esc(text)}</a>`;
}

const STYLE = `
:root{color-scheme:light dark;--bg:#f7f7f8;--card:#fff;--text:#17181c;--muted:#5d606b;--line:#e3e4e8;
--P0:#c22f2f;--P1:#a86200;--P2:#3d63b8;--link:#2457c5}
@media (prefers-color-scheme:dark){:root{--bg:#131418;--card:#1c1e24;--text:#eceef2;--muted:#a2a6b3;
--line:#2e313a;--P0:#ff7b72;--P1:#f0ac4d;--P2:#8fb0ff;--link:#8fb0ff}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);
font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:960px;margin:0 auto;padding:32px 20px 64px}
h1{margin:0;font-size:26px}h2{margin:40px 0 12px;font-size:19px}
.muted{color:var(--muted)}a{color:var(--link);overflow-wrap:anywhere}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:24px}
.stat,details,figure{background:var(--card);border:1px solid var(--line);border-radius:10px}
.stat{padding:14px 16px}.stat b{display:block;font-size:28px}
details{margin-bottom:8px;padding:12px 16px}summary{cursor:pointer;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.tag{font-size:12px;font-weight:700;border:1px solid currentColor;border-radius:5px;padding:0 6px}
.P0{color:var(--P0)}.P1{color:var(--P1)}.P2{color:var(--P2)}
ul{padding-left:18px;margin:10px 0 0}li{margin:4px 0;overflow-wrap:anywhere}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
figure{margin:0;overflow:hidden}figure img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top}
figcaption{padding:10px 12px;font-size:13px;overflow-wrap:anywhere}`;

/**
 * A single HTML file that can be opened or sent on its own: styles and
 * thumbnails are inlined, and it contains no script. Very large audits keep
 * their thumbnails in pages/ instead.
 *
 * @param {import('./types.mjs').AuditResult} result
 * @param {{ readImage?: (file: string) => Buffer | null }} [io]
 */
export function renderHtml(result, { readImage = () => null } = {}) {
  const pages = result.pages || [];
  const groups = groupFindings(result.findings || []);

  const stats = [
    `<div class="stat"><b>${pages.length}</b>pages checked</div>`,
    ...SEVERITIES.map(
      (s) =>
        `<div class="stat"><b class="${s}">${groups.filter((g) => g.severity === s).length}</b>${LABELS[s]} issues (${s})</div>`,
    ),
  ].join('');

  const issues = groups
    .map((g) => {
      const messages = new Set(g.items.map((i) => i.message));
      const rows = g.urls.map((url) => {
        const item = messages.size > 1 && g.items.find((i) => i.url === url);
        return `<li>${link(url)}${item ? `<br><span class="muted">${esc(item.message)}</span>` : ''}</li>`;
      });
      const common = messages.size === 1 || !g.urls.length
        ? [...messages].map((m) => `<p class="muted">${esc(m)}</p>`).join('')
        : '';
      return `<details${g.severity === 'P0' ? ' open' : ''}><summary><span class="tag ${g.severity}">${g.severity}</span><strong>${esc(g.title)}</strong><span class="muted">${g.urls.length} page(s)</span></summary>${common}<ul>${rows.join('')}</ul></details>`;
    })
    .join('');

  const shots = pages
    .map((p) => {
      const thumb = p.files?.find((f) => f.endsWith('_thumb.jpg'));
      const embed = pages.length <= MAX_EMBEDDED;
      const data = thumb && embed ? readImage(thumb) : null;
      const src = data
        ? `data:image/jpeg;base64,${data.toString('base64')}`
        : thumb && !embed
          ? `pages/${encodeURIComponent(thumb)}`
          : '';
      const full = p.files?.find((f) => f.endsWith('_full.png')) || p.files?.find((f) => f.endsWith('.png'));
      const img = src
        ? `<img alt="Screenshot of ${esc(p.title || p.url)}" loading="lazy" src="${esc(src)}">`
        : '';
      const shot = full && img ? `<a href="pages/${esc(encodeURIComponent(full))}">${img}</a>` : img;
      const status = p.blocked ? p.blocked.kind : p.error ? 'failed' : `HTTP ${p.status || '?'}`;
      return `<figure>${shot}<figcaption><strong>${esc(p.title || '(no title)')}</strong><br>${link(p.url)}<br><span class="muted">${esc(status)}</span></figcaption></figure>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: 'self' file:">
<title>WebScout audit: ${esc(result.url)}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>WebScout audit</h1>
<p class="muted">${link(result.url)} · ${esc(result.startedAt)}</p>
<div class="stats">${stats}</div>
<h2>Issues</h2>
${issues || '<p>No automated findings. Still review the screenshots by hand.</p>'}
<h2>Pages</h2>
<div class="grid">${shots}</div>
<p class="muted">Automated checks do not replace a manual review. WebScout never bypasses CAPTCHAs or login walls.</p>
</main>
</body>
</html>
`;
}
