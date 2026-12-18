import { runDoctor } from './doctor.mjs';
import { parseArgs } from './config.mjs';
import { runAudit } from './audit.mjs';

function printHelp() {
  console.log(`webscout — local website audit CLI

Usage:
  webscout doctor
  webscout audit <url> [options]

Options:
  --out <dir>          Output folder (default: ./reports/<host>)
  --crawl              Follow same-origin links
  --max-pages <n>      Crawl limit (default: 25)
  --mobile             Also capture a mobile viewport
  --i-own-this         Confirm you may audit this URL
  --ignore-robots      Ignore robots.txt Disallow (prints a warning)
  --delay-ms <n>       Pause between pages (default: 500)
  --help, -h           Show this help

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
