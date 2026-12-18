# WebScout

Local CLI that opens a site in Chromium, takes screenshots, and writes a short audit report.

Use it on sites you own or have permission to test. It runs on your machine. Nothing is uploaded by the tool.

## Install

```bash
git clone https://github.com/mohabdelkarim/WebScout.git
cd WebScout
npm install
npx playwright install chromium
```

Optional global link:

```bash
npm link
```

## Usage

```bash
node bin/webscout.mjs doctor
node bin/webscout.mjs audit http://127.0.0.1:4173/
node bin/webscout.mjs audit https://yoursite.com --i-own-this --pages 20 --out ./reports/yoursite
node bin/webscout.mjs audit https://yoursite.com --i-own-this --all
```

Remote URLs need `--i-own-this`. That flag is your confirmation, not a legal waiver.

### How many pages

| Flag | Meaning |
|------|---------|
| (default) | Only the URL you pass |
| `--pages 20` | Up to 20 pages (smart crawl + sitemap seeds) |
| `--all` | As many as practical (cap 200) |
| `--include /about,/contact` | Force extra seeds |
| `--no-smart` | Disable priority ordering |
| `--no-sitemap` | Do not read sitemap.xml |

### Useful flags

| Flag | Meaning |
|------|---------|
| `--crawl` | Multi-page mode (default cap 25) |
| `--max-pages <n>` | Crawl cap (implies crawl when n > 1) |
| `--mobile` | Extra mobile viewport shot |
| `--ignore-robots` | Skip robots.txt Disallow (prints a warning) |
| `--delay-ms <n>` | Pause between pages |
| `--fresh` | Wipe `--out` and start over |
| `--resume` | Continue a partial crawl (default when `index.json` exists in `--out`) |

Long `--all` runs write `index.json` and partial reports after each page. If a run stops early, run the same command again with the same `--out` folder to pick up where it left off.

### Exit codes

| Code | Meaning |
|------|---------|
| 0 | OK / only low-severity notes |
| 1 | P0 or P1 findings |
| 2 | Challenge, auth wall, or hard failure |
| 3 | Bad input |

## What it checks

- Screenshots (full page + viewport)
- Basic SEO (title, description, H1, canonical, Open Graph)
- Soft-404 pages (HTTP 200 with “not found” copy)
- Passive security headers
- Cookie/overlay noise (best effort)
- Bot challenges and login redirects (detect and stop; never bypass)

Sample report shape: [examples/sample_report.md](examples/sample_report.md)

## What it will not do

- Solve CAPTCHAs or Cloudflare challenges
- Log into accounts
- Host a “scan any website” SaaS

See [docs/LEGAL.md](docs/LEGAL.md).

## Tests

```bash
npm run test:unit
npm run test:e2e
```

E2E spins a tiny fixture site under `test/fixtures/site`.

## License

MIT
