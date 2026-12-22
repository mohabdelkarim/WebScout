# Legal notes

This is not legal advice. It is how WebScout is meant to be used.

## What WebScout is

WebScout runs on your machine. You point it at a URL. It opens pages in Chromium, takes screenshots, and writes a local report. Nothing is uploaded by the tool itself.

## What you should audit

Use it on sites you own, operate, or have clear permission to test. The `--i-own-this` flag is a confirmation from you, not a legal shield.

## What WebScout will not do

- It does not solve CAPTCHAs or bypass bot challenges.
- It does not break into logged-in areas.
- It does not click buttons on your site, other than known cookie consent controls.
- By default it respects `robots.txt` rules.

If a page shows a challenge or login wall, WebScout records that and moves on.

## Why there is no hosted "scan any site" SaaS here

Running a crawler from your servers against third-party sites without permission raises privacy, contract (terms of service), and unauthorized-access issues in many places. A local tool that you run against your own property keeps the risk profile smaller and clearer.

## Data

Reports and screenshots stay in the folder you choose. Do not commit other people's personal data into a public repo.

## References worth reading (not exhaustive)

- GDPR principles (purpose limitation, minimization) if you process personal data
- Site terms of service and robots.txt
- Local computer misuse / unauthorized access rules in your country
