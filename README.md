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
node bin/webscout.mjs audit https://yoursite.com --i-own-this --crawl --max-pages 30 --out ./reports/yoursite
```

Remote URLs need `--i-own-this`. That flag is your confirmation, not a legal waiver.

### Useful flags

| Flag | Meaning |
|------|---------|
| `--crawl` | Follow same-origin links |
| `--max-pages <n>` | Crawl cap (default 25) |
| `--mobile` | Extra mobile viewport shot |
| `--ignore-robots` | Skip robots.txt Disallow (prints a warning) |
| `--delay-ms <n>` | Pause between pages |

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
