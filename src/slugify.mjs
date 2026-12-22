import { createHash } from 'node:crypto';

// Leaves room for the serial, suffix and folder within OS path limits.
const MAX_LENGTH = 60;

function readable(value) {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    // keep malformed escapes as they are
  }
  return decoded.replace(/[^\p{L}\p{N}._=-]+/gu, '_');
}

/**
 * @param {string} url
 * @returns {string}
 */
export function slugify(url) {
  const u = new URL(url);
  let p = u.pathname.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
  p = readable(p.replace(/^\//, ''));
  if (u.search) p = `${p}__${readable(u.searchParams.toString())}`;
  if (p.length > MAX_LENGTH) {
    const hash = createHash('sha1').update(url).digest('hex').slice(0, 8);
    p = `${p.slice(0, MAX_LENGTH)}-${hash}`;
  }
  return p || 'root';
}
