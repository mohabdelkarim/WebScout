import fs from 'node:fs';
import path from 'node:path';
import { capturePage } from './capture.mjs';
import { attachConsoleNetwork } from './checks/console_network.mjs';
import { checkSeo } from './checks/seo.mjs';
import { checkSoft404 } from './checks/soft_404.mjs';
import { checkUx } from './checks/ux.mjs';

/**
 * Capture and check one URL.
 *
 * @param {import('playwright').Page} page
 * @param {string} url
 * @param {object} opts
 * @param {import('./config.mjs').AuditConfig} opts.config
 * @param {string} opts.name
 * @param {(finalUrl: string) => boolean} opts.allowed false discards a redirect target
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

    if (!allowed(captured.finalUrl)) {
      for (const file of captured.files) {
        fs.rmSync(path.join(config.outDir, 'pages', file), { force: true });
      }
      return { skipped: captured.finalUrl };
    }

    const found = captured.blocked
      ? [{ id: captured.blocked.kind, severity: 'P0', message: captured.blocked.reason }]
      : [...checkSeo(captured), ...checkSoft404(captured), ...checkUx(captured), ...net.flush()];

    return { captured, findings: found.map((f) => ({ ...f, url })) };
  } finally {
    net.flush();
  }
}
