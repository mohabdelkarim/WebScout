/**
 * @param {{ hasViewportMeta?: boolean }} page
 * @returns {import('./seo.mjs').Finding[]}
 */
export function checkUx(page) {
  if (page.hasViewportMeta !== false) return [];
  return [
    { id: 'ux_viewport', severity: 'P1', message: 'Missing meta viewport (mobile layout risk)' },
  ];
}
