# Changelog

## 0.2.0

### Added
- Standalone HTML report with thumbnails.
- Accessibility checks with axe-core (`--no-a11y` to skip).
- Findings grouped by problem instead of repeated per page.
- Lint and type-check in CI.
- Scheduled health check, engine upgrades and security scans.

### Fixed
- Capture no longer clicks arbitrary "Accept", "Skip" or "Close" buttons.
- Re-running a finished audit returns current results, not the old report.
- Resume keeps the pending queue and retries failed pages.
- Pages with an embedded CAPTCHA widget are audited instead of reported as blocked.
- An audit that could not check any page no longer exits successfully.
- Start-URL redirects such as apex to `www` are followed.
- Long non-Latin paths and trailing slashes no longer fail pages.
- `robots.txt` parsing: `Allow`, wildcards, agent groups and redirects.
- Fewer false soft-404 and HTTPS findings; request timeouts; stricter CLI parsing.
- Splash, welcome and cookie overlays no longer end up in screenshots.

### Changed
- `--all` audits every page it can find instead of stopping at 200.
- Removed the cookie-keyword heuristic, which fired on almost every page.
- `report.json` no longer contains local file paths.

## 0.1.0

First public release.
