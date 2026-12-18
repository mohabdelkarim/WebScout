/**
 * @param {string} url
 * @returns {string}
 */
export function slugify(url) {
  const u = new URL(url);
  let p = u.pathname.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
  p = p.replace(/^\//, '').replace(/[^a-zA-Z0-9._-]+/g, '_');
  if (u.search) {
    const q = u.searchParams.toString().replace(/[^a-zA-Z0-9._=-]+/g, '_').slice(0, 40);
    p = `${p}__${q}`;
  }
  return p || 'root';
}
