# WebScout

[![ci](https://github.com/mohabdelkarim/WebScout/actions/workflows/ci.yml/badge.svg)](https://github.com/mohabdelkarim/WebScout/actions/workflows/ci.yml)

A local command-line audit for websites you own. It crawls your pages in a real Chromium, checks SEO, accessibility, security headers and broken pages, and writes one report you can send to a client or a teammate.

![WebScout HTML report](examples/report.png)

## Why

Small site owners need a quick answer to "what is broken on my site?" without signing up to a SaaS or uploading anything. WebScout runs on your machine, needs no account and keeps every screenshot and report on your disk.

## Quick start

Requires Node.js 20 or newer.

```bash
git clone https://github.com/mohabdelkarim/WebScout.git
cd WebScout
npm install
node bin/webscout.mjs audit https://yoursite.com --i-own-this --pages 20
```

`npm install` also downloads Chromium. `node bin/webscout.mjs doctor` checks the setup.

Open `reports/yoursite.com/report.html` when it finishes.

## What it checks

| Area | Checks |
|------|--------|
| Pages | HTTP errors, soft 404s, very thin pages, failed captures |
| SEO | Title (missing, short, long, duplicated), meta description, H1, canonical, Open Graph |
| Accessibility | WCAG 2.x A and AA rules through [axe-core](https://github.com/dequelabs/axe-core) |
| Security headers | HTTPS, HSTS, CSP, framing, Referrer-Policy, open CORS |
| Front end | JavaScript errors, failed requests, missing viewport |
| Access | Bot challenges and login walls are detected and reported, never bypassed |

Findings are ranked P0 (critical), P1 (important) and P2 (minor), and grouped so one problem on 200 pages is one line, not 200.

## Output

| File | Use |
|------|-----|
| `report.html` | Self-contained report with thumbnails; no scripts, no external assets |
| `report.md` | The same findings as text ([sample](examples/sample_report.md)) |
| `report.json` | For scripts and CI |
| `pages/` | Viewport and full-page screenshots |

## Options

| Flag | Meaning |
|------|---------|
| (none) | Audit only the URL you pass |
| `--pages <n>` | Crawl up to n pages, seeded from `sitemap.xml` |
| `--all` | Every page it can find (sitemap and links), in fast mode |
| `--fast` | Viewport shots only, shorter waits |
| `--mobile` | Add a mobile screenshot |
| `--include /about,/contact` | Extra starting pages |
| `--no-a11y` | Skip accessibility checks |
| `--no-smart` | Crawl in discovery order instead of by priority |
| `--no-sitemap` | Do not read `sitemap.xml` |
| `--delay-ms <n>` | Pause between pages (default 500, 0 in fast mode) |
| `--out <dir>` | Output folder (default `reports/<host>`) |
| `--fresh` | Discard the previous run and start over |
| `--resume` | Continue a finished run, for example with a larger `--pages` |
| `--ignore-robots` | Do not apply `robots.txt` rules |
| `--i-own-this` | Required for any non-local URL |

`--all` has no page limit. Sorting, filtering and tracking parameters are treated as the same page, links that change a cart or log out are not followed, and one path is capped at 100 query variants so calendars and facets cannot loop forever.

If a run is interrupted, run the same command again and it continues where it stopped. A finished run is replaced by a fresh one.

### Exit codes

| Code | Meaning |
|------|---------|
| 0 | No P0 or P1 findings |
| 1 | P0 or P1 findings |
| 2 | Something could not be checked (challenge, login wall, failed page) |
| 3 | Bad input |

## Safety decisions

An audit tool that visits a live shop must not change anything on it.

- **No clicks on your site**, except the controls of known cookie consent managers, preferring "reject". Other popups are hidden with CSS.
- **Consent first.** Remote URLs need `--i-own-this`, and a redirect to a different host is refused.
- **`robots.txt` is respected**, including `Allow`, wildcards and rules naming `WebScout`.
- **Untrusted content stays inert.** Everything taken from the audited site is escaped in the report.

See [docs/LEGAL.md](docs/LEGAL.md).

## Limits

- Automated accessibility rules find only part of real accessibility problems.
- It audits what an anonymous visitor sees; it does not log in.
- Security checks read response headers. They are not a penetration test.
- Screenshots of heavily animated pages can differ between runs.

## How it works

```
cli / config        parse and validate the command
start_url           follow redirects, refuse other hosts
audit               orchestrate the crawl
  robots, crawl     rules, sitemap, priority queue
  page_audit        capture one page and run checks/
  session, resume   checkpoints and interrupted runs
report, report_html grouped Markdown, JSON and HTML
```

## Development

```bash
npm test            # unit and end-to-end tests against local fixture sites
npm run lint
npm run typecheck   # checks the JSDoc types
```

## Automation

- **health** (weekdays): runs the tests and audits public practice sites; [docs/health.md](docs/health.md) changes only when the results do.
- **upgrade engines** (weekly): moves to the newest Playwright and axe-core if every check passes.
- **security** (weekly and on every change): `npm audit` and CodeQL.

## License

MIT
