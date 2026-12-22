import { runDoctor } from './doctor.mjs';
import { parseArgs } from './config.mjs';
import { runAudit } from './audit.mjs';

function printHelp() {
  console.log(`webscout — local website audit CLI

Usage:
  webscout doctor
  webscout audit <url> [options]

How many pages:
  (default)            Only the URL you pass
  --pages <n>          Capture up to N pages (smart crawl + sitemap)
  --all                Every page it can find, no limit (turns on --fast)
  --fast               Viewport-only shots, shorter waits (much quicker)
  --crawl              Same as enabling multi-page (uses --max-pages, default 25)
  --max-pages <n>      Alias used with --crawl (also implies crawl when n > 1)
  --include <urls>     Extra seeds (comma-separated paths or URLs)

Note: large sites take a while with --all. Ctrl+C is safe; run again to continue.

Smart crawl (default on when multi-page):
  Prefer nav / important paths, skip junk files, score deep/query URLs lower.
  --no-smart           FIFO order instead
  --no-sitemap         Do not seed from sitemap.xml

Resume (long crawls):
  An interrupted run continues when you re-run with the same --out.
  A finished run is replaced by a new one.
  --fresh              Discard the previous run in --out, even if interrupted
  --resume             Continue a finished run, e.g. to extend it with a larger --pages

Other:
  --out <dir>          Output folder (default: ./reports/<host>)
  --mobile             Also capture a mobile viewport
  --no-a11y            Skip the accessibility checks (axe-core)
  --i-own-this         Confirm you may audit this URL
  --ignore-robots      Ignore robots.txt Disallow (prints a warning)
  --delay-ms <n>       Pause between pages (default: 500)
  --help, -h           Show this help

Examples:
  webscout audit https://yoursite.com --i-own-this --pages 20
  webscout audit https://yoursite.com --i-own-this --all
  webscout audit https://yoursite.com --i-own-this --pages 10 --include /about,/contact
  webscout audit http://localhost:8080/ --pages 15

Exit codes:
  0  ok / only low findings
  1  findings above threshold
  2  blocked or incomplete (challenge, auth, hard failures)
  3  bad input
`);
}

/**
 * @param {string[]} argv
 * @returns {Promise<number>}
 */
export async function runCli(argv) {
  if (argv.length === 0 || argv.includes('-h') || argv.includes('--help')) {
    printHelp();
    return argv.length === 0 ? 3 : 0;
  }

  const cmd = argv[0];
  if (cmd === 'doctor') {
    return runDoctor();
  }

  if (cmd === 'audit') {
    try {
      const config = parseArgs(argv.slice(1));
      return await runAudit(config);
    } catch (err) {
      console.error(err.message || err);
      return 3;
    }
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  return 3;
}
