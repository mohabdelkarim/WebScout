/**
 * @typedef {'BLOCKED_BY_CHALLENGE'|'AUTH_GATED'|'RATE_LIMITED'|null} ChallengeKind
 */

/**
 * @param {string} html
 * @param {{ title?: string, finalUrl?: string, requestedUrl?: string, status?: number }} [ctx]
 * @returns {{ kind: ChallengeKind, reason: string } | null}
 */
export function detectChallengeFromHtml(html, ctx = {}) {
  const title = (ctx.title || '').toLowerCase();
  const text = `${title}\n${html}`.toLowerCase();
  const status = ctx.status || 0;

  if (status === 429) {
    return { kind: 'RATE_LIMITED', reason: 'HTTP 429' };
  }

  if (
    text.includes('cf-challenge') ||
    text.includes('cf-turnstile') ||
    text.includes('challenges.cloudflare.com') ||
    title.includes('just a moment') ||
    text.includes('attention required') && text.includes('cloudflare')
  ) {
    return { kind: 'BLOCKED_BY_CHALLENGE', reason: 'Cloudflare or similar challenge page' };
  }

  if (
    text.includes('g-recaptcha') ||
    text.includes('recaptcha/api') ||
    text.includes('hcaptcha.com') ||
    text.includes('h-captcha') ||
    text.includes('data-sitekey') && (text.includes('captcha') || text.includes('turnstile')) ||
    /iframe[^>]+src=["'][^"']*captcha/i.test(html)
  ) {
    return { kind: 'BLOCKED_BY_CHALLENGE', reason: 'CAPTCHA widget detected' };
  }

  if (text.includes('verify you are human') || text.includes('i\'m not a robot') || text.includes('im not a robot')) {
    return { kind: 'BLOCKED_BY_CHALLENGE', reason: 'Human verification prompt' };
  }

  if (ctx.finalUrl && ctx.requestedUrl) {
    try {
      const finalPath = new URL(ctx.finalUrl).pathname.toLowerCase();
      const reqHost = new URL(ctx.requestedUrl).host;
      const finalHost = new URL(ctx.finalUrl).host;
      if (finalHost === reqHost) {
        if (/\/(login|signin|sign-in|auth|account\/login)/i.test(finalPath)) {
          const reqPath = new URL(ctx.requestedUrl).pathname.toLowerCase();
          if (!/\/(login|signin|sign-in|auth)/i.test(reqPath)) {
            return { kind: 'AUTH_GATED', reason: `Redirected to ${finalPath}` };
          }
        }
      }
    } catch {
      // ignore bad urls
    }
  }

  return null;
}

/**
 * @param {import('playwright').Page} page
 * @param {{ requestedUrl: string, status?: number }} ctx
 */
export async function detectChallenge(page, ctx) {
  const html = await page.content();
  const title = await page.title();
  return detectChallengeFromHtml(html, {
    title,
    finalUrl: page.url(),
    requestedUrl: ctx.requestedUrl,
    status: ctx.status,
  });
}
