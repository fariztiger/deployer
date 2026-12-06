/**
 * Site origin used for anything the OUTSIDE world has to call back — Blink
 * icons, action hrefs, OG cards.
 *
 * Why this exists: `SOVEREIGN_PREDICT_URL` used to fall back to a hardcoded
 * `https://tsp-sp.vercel.app`, so any environment without NEXT_PUBLIC_SITE_URL
 * advertised a domain that is not the site. That is how Blink clients ended up
 * rendering links to the wrong host, and a wrong host means the icon 404s and
 * the trade buttons point at a different deployment.
 *
 * Resolution order (first usable value wins):
 *   1. NEXT_PUBLIC_SITE_URL          — never wrong once set; set it per project
 *   2. VERCEL_PROJECT_PRODUCTION_URL — the project's stable production domain
 *   3. VERCEL_URL                    — the exact deployment serving this request
 *   4. http://localhost:3000         — local dev only
 *
 * There is deliberately NO hardcoded production domain, so changing the domain
 * later cannot leave a stale host baked into the Blink response.
 */

function normaliseOrigin(value: string | undefined | null): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (!url.hostname) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Origin for server-side use (route handlers, metadata). */
export function getSiteOrigin(): string {
  const explicit = normaliseOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (explicit) return explicit;

  const production = normaliseOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (production) return production;

  const deployment = normaliseOrigin(process.env.VERCEL_URL);
  if (deployment) return deployment;

  return 'http://localhost:3000';
}

/** Bare host (no scheme) for display, e.g. `tspsp.vercel.app`. */
export function getSiteHost(): string {
  try {
    return new URL(getSiteOrigin()).host;
  } catch {
    return 'localhost:3000';
  }
}

/**
 * Client-safe variant: the browser already knows the real origin, so use it.
 * This is what keeps Blink links correct even if an env var is missing or the
 * deployment is reached through a different host (preview alias, custom domain).
 */
export function getClientOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return getSiteOrigin();
}
