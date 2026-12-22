import fs from 'node:fs';
import path from 'node:path';
import { capturePage } from './capture.mjs';
import { bareHost } from './start_url.mjs';
import { checkAccessibility } from './checks/a11y.mjs';
import { attachConsoleNetwork } from './checks/console_network.mjs';
import { checkSeo } from './checks/seo.mjs';
import { checkSoft404 } from './checks/soft_404.mjs';
import { checkUx } from './checks/ux.mjs';

/** @param {string} requested @param {string} finalUrl */
export function judgeRedirect(requested, finalUrl) {
  const from = new URL(requested);
  const to = new URL(finalUrl);
  return {
    sameSite: bareHost(from) === bareHost(to),
    downgrade: from.protocol === 'https:' && to.protocol === 'http:',
  };
}

/**
 * Capture and check one URL.
 *
 * @param {import('playwright').Page} page
 * @param {string} url
 * @param {object} opts
 * @param {import('./config.mjs').AuditConfig} opts.config
 * @param {string} opts.name
 * @param {(requested: string, finalUrl: string) => boolean} opts.allowed false discards a redirect target
 * @returns {Promise<{ captured: any, findings: any[] } | { skipped: string }>}
 */
export async function auditPage(page, url, { config, name, allowed }) {
  const net = attachConsoleNetwork(page);
  try {
    const captured = await capturePage(page, url, {
      outDir: config.outDir,
      name,
      mobile: config.mobile,
      fast: config.fast,
    });

    if (!allowed(url, captured.finalUrl)) {
      for (const file of captured.files) {
        fs.rmSync(path.join(config.outDir, 'pages', file), { force: true });
      }
      return { skipped: captured.finalUrl };
    }

    let found;
    if (captured.blocked) {
      found = [{ id: captured.blocked.kind, severity: 'P0', message: captured.blocked.reason }];
    } else if (captured.status >= 400) {
      // The error is the finding; grading the error page's SEO would be noise.
      found = [...checkSoft404(captured), ...net.flush()];
    } else {
      // Flush first, so axe itself cannot add errors to the page's report.
      found = [...checkSeo(captured), ...checkSoft404(captured), ...checkUx(captured), ...net.flush()];
      if (config.a11y) found.push(...(await checkAccessibility(page)));
    }
    if (judgeRedirect(url, captured.finalUrl).downgrade) {
      found.push({
        id: 'sec_https_downgrade',
        severity: 'P1',
        message: `HTTPS page redirects to unencrypted ${captured.finalUrl}`,
      });
    }

    return { captured, findings: found.map((f) => ({ ...f, url })) };
  } finally {
    net.flush();
  }
}
