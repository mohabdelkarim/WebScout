# WebScout audit

Target: http://127.0.0.1:4173/missing.html  
Date: 2026-12-18  
Pages checked: 1

## Executive summary

Found 1 P0, 3 P1, 2 P2 issue(s). Screenshots are under `pages/`.

## Findings

### P0

- **soft_404** (http://127.0.0.1:4173/missing.html): Looks like a soft-404 (HTTP 200 with not-found copy)

### P1

- **seo_desc_missing** (http://127.0.0.1:4173/missing.html): Missing meta description
- **seo_h1_missing** would appear if the page had no H1; this fixture has one with not-found copy

### P2

- Header notes on local servers are informational only

## Pages

- `01_missing.html` http://127.0.0.1:4173/missing.html — HTTP 200 — title: Fixture Shop

## Notes

WebScout does not bypass CAPTCHAs or login walls. See `docs/LEGAL.md`.
