export const bareHost = (url) => url.hostname.replace(/^www\./i, '');

/**
 * Follow the start URL's redirects before crawling, so robots.txt, the sitemap
 * and the same-origin filter all use the origin the site really lives on.
 * A redirect to a different host is refused: consent covers the site named.
 *
 * @param {string} url
 * @param {Record<string, string>} headers
 * @returns {Promise<string>}
 */
export async function resolveStartUrl(url, headers = {}) {
  let current = new URL(url);
  for (let hop = 0; hop < 10; hop += 1) {
    let res;
    try {
      res = await fetch(current, { headers, redirect: 'manual', signal: AbortSignal.timeout(15000) });
    } catch {
      return current.href; // the browser visit will report the real error
    }
    await res.body?.cancel();
    const location = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !location) return current.href;

    const next = new URL(location, current);
    // Only an origin change matters here. Redirects within the origin are left
    // to the browser, so a bounce to a login page is still detected.
    if (next.origin === current.origin) return current.href;
    if (bareHost(next) !== bareHost(current)) {
      throw new Error(
        `${url} redirects to a different site (${next.origin}). Audit that URL directly if you own it.`,
      );
    }
    current = next;
  }
  return current.href;
}
