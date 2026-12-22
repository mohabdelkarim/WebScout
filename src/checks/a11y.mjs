import { AxeBuilder } from '@axe-core/playwright';

const SEVERITY = { critical: 'P1', serious: 'P1', moderate: 'P2', minor: 'P2' };

/**
 * WCAG 2.x A and AA rules via axe-core. Automated rules catch only part of the
 * accessibility problems a page can have.
 *
 * @param {import('playwright').Page} page
 * @returns {Promise<import('../types.mjs').Finding[]>}
 */
export async function checkAccessibility(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  return violations.map((v) => ({
    id: `a11y_${v.id}`,
    severity: /** @type {import('../types.mjs').Severity} */ (SEVERITY[v.impact || 'minor']),
    message: `${v.help} (${v.nodes.length} element(s), e.g. ${v.nodes[0]?.target.join(' ')})`,
  }));
}
