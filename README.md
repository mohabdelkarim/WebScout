# WebScout

[![ci](https://github.com/mohabdelkarim/WebScout/actions/workflows/ci.yml/badge.svg)](https://github.com/mohabdelkarim/WebScout/actions/workflows/ci.yml)

**Find what is wrong with your website, with one command.**

WebScout opens your site in a real browser, visits its pages, takes a picture of each one and gives you a report in plain language: broken pages, missing Google titles and descriptions, accessibility problems and missing security settings.

Everything runs on your computer. No account, no upload, no subscription.

## Try it in three steps

You need [Node.js](https://nodejs.org) 20 or newer.

**1. Install**

```bash
git clone https://github.com/mohabdelkarim/WebScout.git
cd WebScout
npm install
```

**2. Check your site** (replace the address with yours)

```bash
node bin/webscout.mjs audit https://yoursite.com --i-own-this --pages 20
```

`--i-own-this` confirms the site is yours or that you have permission to test it.

**3. Open the report**

It is saved in `reports/yoursite.com/report.html`. Double-click it.

## Quick tour

Open the [sample report](docs/health.md) and pick a finding. After installation, run `node bin/webscout.mjs audit https://your-site.example --i-own-this --pages 5` with your own URL.

## What the report looks like

A real audit of [books.toscrape.com](https://books.toscrape.com), a public practice shop:

<p align="center">
  <img src="examples/report.png" alt="Example WebScout report: pages checked, issues ranked by importance and page screenshots" width="720">
</p>

Problems are ranked **P0** (fix now), **P1** (important) and **P2** (nice to fix). Each one is listed once, with every page it affects.

## Which command do I need?

| I want to | Add to the command |
|-----------|--------------------|
| Check one page | nothing |
| Check the 20 most important pages | `--pages 20` |
| Check every page | `--all` |
| See it on a phone screen too | `--mobile` |
| Start again from zero | `--fresh` |

**About `--all`:** there is no page limit. To stay quick it pictures only the first screen of each page. Use `--pages 500` instead if you want pictures of whole pages. A large site can take half an hour or more; you can stop it with Ctrl+C and run the same command again to continue.

## What it checks

| | |
|---|---|
| **Broken pages** | Error pages, "not found" pages that pretend to work, empty pages |
| **Google (SEO)** | Titles, descriptions, headings, duplicates, sharing preview |
| **Accessibility** | Contrast, missing labels and image descriptions (WCAG A and AA) |
| **Security settings** | HTTPS and the protective headers a server should send |
| **Page errors** | JavaScript errors and files that fail to load |

## Is it safe to run on a live site?

Yes, it only looks. It does not fill forms, log in, buy anything or press your buttons. The one exception is a known cookie banner, where it chooses "reject". It follows your `robots.txt` and never tries to get past a CAPTCHA or a login.

## What it cannot do

- See pages behind a login.
- Replace a person testing accessibility: automated rules find only part of the problems.
- Act as a penetration test.

## All options

<details>
<summary>Show every flag and exit code</summary>

| Flag | Meaning |
|------|---------|
| `--pages <n>` | Check up to n pages |
| `--all` | Every page it can find, first screen only |
| `--fast` | First screen only and shorter waits |
| `--mobile` | Add a mobile screenshot |
| `--include /about,/contact` | Extra starting pages |
| `--no-a11y` | Skip accessibility checks |
| `--no-smart` | Visit pages in the order found |
| `--no-sitemap` | Ignore `sitemap.xml` |
| `--delay-ms <n>` | Pause between pages |
| `--out <dir>` | Where to save the report |
| `--fresh` | Discard the previous run |
| `--resume` | Continue a finished run, for example with more pages |
| `--ignore-robots` | Do not apply `robots.txt` |

The report folder also contains `report.md` ([sample](examples/sample_report.md)), `report.json` for scripts and `pages/` with the screenshots.

| Exit code | Meaning |
|-----------|---------|
| 0 | No P0 or P1 problems |
| 1 | P0 or P1 problems found |
| 2 | Something could not be checked |
| 3 | Wrong command |

</details>

## For developers

<details>
<summary>Project layout, tests and automation</summary>

```
src/audit.mjs          runs the crawl
src/crawl.mjs          sitemap and page queue
src/page_audit.mjs     captures one page and runs src/checks/
src/session.mjs        saves progress and resumes
src/report*.mjs        Markdown, JSON and HTML reports
```

```bash
npm test
npm run lint
npm run typecheck
```

- **health** (weekdays): runs the tests and audits public practice sites; [docs/health.md](docs/health.md) changes only when the results do.
- **upgrade engines** (weekly): moves to the newest Playwright and axe-core if every check passes.
- **security** (weekly and on every change): `npm audit` and CodeQL.

</details>

---

[Legal notes](docs/LEGAL.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)

## Scheduled publishing

Scheduled Git writes require the repository secret `PUSH_TOKEN`. The workflow checks the account, primary verified email, remote and branch before publishing through the GitHub CLI. A missing or mismatched credential stops publication. Checkout credentials are never reused for pushes.

For a fork, review the repository and owner checks in the workflow and `.github/owner-git.sh` before enabling scheduled writes. Use a token limited to the intended repository with Contents read/write and Email addresses read. Grant issue or pull request permissions only if you use those features.
