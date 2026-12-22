# WebScout audit

Target: http://127.0.0.1:4173/
Date: 2026-12-22T15:04:37.841Z
Pages checked: 6

## Summary

11 kinds of issue: 2 P0, 4 P1, 5 P2. Screenshots are under `pages/`.

## P0

### Soft 404 (not-found page served as 200) (`soft_404`, 1 page)

Looks like a soft-404 (HTTP 200 with not-found copy)

- http://127.0.0.1:4173/missing.html

### Blocked by a bot challenge (`BLOCKED_BY_CHALLENGE`, 1 page)

CAPTCHA widget detected

- http://127.0.0.1:4173/captcha.html

## P1

### Page title too short (`seo_title_short`, 2 pages)

- http://127.0.0.1:4173/missing.html: Title is short (12 chars): "Fixture Shop"
- http://127.0.0.1:4173/login.html: Title is short (5 chars): "Login"

### Missing meta description (`seo_desc_missing`, 2 pages)

Missing meta description

- http://127.0.0.1:4173/missing.html
- http://127.0.0.1:4173/login.html

### Missing meta viewport (`ux_viewport`, 2 pages)

Missing meta viewport (mobile layout risk)

- http://127.0.0.1:4173/missing.html
- http://127.0.0.1:4173/login.html

### Accessibility: label (`a11y_label`, 1 page)

Form elements must have labels (1 element(s), e.g. input)

- http://127.0.0.1:4173/login.html

## P2

### Missing canonical link (`seo_canonical_missing`, 4 pages)

No canonical link

- http://127.0.0.1:4173/about.html
- http://127.0.0.1:4173/missing.html
- http://127.0.0.1:4173/login.html
- http://127.0.0.1:4173/lazy.html

### Missing Open Graph title (`seo_og_missing`, 4 pages)

Missing Open Graph title

- http://127.0.0.1:4173/about.html
- http://127.0.0.1:4173/missing.html
- http://127.0.0.1:4173/login.html
- http://127.0.0.1:4173/lazy.html

### Missing Content-Security-Policy (`sec_csp`, 1 page)

Missing Content-Security-Policy

- http://127.0.0.1:4173/

### Can be framed by other sites (`sec_xfo`, 1 page)

Missing X-Frame-Options (and no CSP frame-ancestors)

- http://127.0.0.1:4173/

### Missing Referrer-Policy (`sec_referrer`, 1 page)

Missing Referrer-Policy

- http://127.0.0.1:4173/

## Pages

- `01_root` http://127.0.0.1:4173/ — HTTP 200 — title: Fixture Shop Home Page
- `02_about.html` http://127.0.0.1:4173/about.html — HTTP 200 — title: About Fixture Shop
- `03_missing.html` http://127.0.0.1:4173/missing.html — HTTP 200 — title: Fixture Shop
- `04_captcha.html` http://127.0.0.1:4173/captcha.html — blocked:BLOCKED_BY_CHALLENGE — title: Human check
- `05_login.html` http://127.0.0.1:4173/login.html — HTTP 200 — title: Login
- `06_lazy.html` http://127.0.0.1:4173/lazy.html — HTTP 200 — title: Lazy image fixture page

## Notes

WebScout does not bypass CAPTCHAs or login walls. See `docs/LEGAL.md`.
