import { chromium } from 'playwright';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

/**
 * @returns {Promise<number>}
 */
export async function runDoctor() {
  let ok = true;

  try {
    const pkg = require('playwright/package.json');
    console.log(`playwright: ${pkg.version}`);
  } catch {
    console.error('playwright package is missing. Run: npm install');
    return 2;
  }

  try {
    const browser = await chromium.launch({ headless: true });
    await browser.close();
    console.log('chromium: ok');
  } catch (err) {
    ok = false;
    console.error('chromium: missing or broken');
    console.error(String(err.message || err));
    console.error('Fix: npx playwright install chromium');
  }

  console.log(ok ? 'doctor: ready' : 'doctor: fix the issues above');
  return ok ? 0 : 2;
}
