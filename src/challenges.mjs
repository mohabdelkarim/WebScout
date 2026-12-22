/**
 * @typedef {'BLOCKED_BY_CHALLENGE'|'AUTH_GATED'|'RATE_LIMITED'|null} ChallengeKind
 */

const LOGIN_PATH = /\/(login|signin|sign-in|auth)(\/|\.|$)/i;

/** Little text and no navigation: the shape of an interstitial. */
function isBarePage(html) {
  if (/<nav\b/i.test(html)) return false;
  if ((html.match(/<a\s[^>]*href=/gi) || []).length >= 2) return false;
  const visible = html
    .replace(/<(script|style|noscript|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return visible.length < 600;
}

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
    title.includes('just a moment') ||
    text.includes('cf-challenge-running') ||
    text.includes('id="challenge-form"') ||
    (title.includes('attention required') && text.includes('cloudflare'))
  ) {
    return { kind: 'BLOCKED_BY_CHALLENGE', reason: 'Cloudflare or similar challenge page' };
  }

  // CAPTCHA widgets are normal on contact and signup forms. They only mean
  // "blocked" when the widget is essentially all the page has.
  const gate = status === 403 || status === 503 || isBarePage(html);

  if (gate && (
    text.includes('cf-turnstile') ||
    text.includes('challenges.cloudflare.com') ||
    text.includes('cf-challenge') ||
    text.includes('g-recaptcha') ||
    text.includes('recaptcha/api') ||
    text.includes('hcaptcha.com') ||
    text.includes('h-captcha') ||
    text.includes('data-sitekey') && (text.includes('captcha') || text.includes('turnstile')) ||
    /iframe[^>]+src=["'][^"']*captcha/i.test(html)
  )) {
    return { kind: 'BLOCKED_BY_CHALLENGE', reason: 'CAPTCHA widget detected' };
  }

  if (gate && (text.includes('verify you are human') || text.includes('i\'m not a robot') || text.includes('im not a robot'))) {
    return { kind: 'BLOCKED_BY_CHALLENGE', reason: 'Human verification prompt' };
  }

  if (ctx.finalUrl && ctx.requestedUrl) {
    try {
      const finalPath = new URL(ctx.finalUrl).pathname.toLowerCase();
      const reqHost = new URL(ctx.requestedUrl).host;
      const finalHost = new URL(ctx.finalUrl).host;
      if (finalHost === reqHost) {
        if (LOGIN_PATH.test(finalPath)) {
          const reqPath = new URL(ctx.requestedUrl).pathname.toLowerCase();
          if (!LOGIN_PATH.test(reqPath)) {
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
