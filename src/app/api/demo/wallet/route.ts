import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, readJsonWithLimit, safeSecretEqual } from '@/lib/security';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

/**
 * Restricted Judge-only Devnet signing key endpoint.
 *
 * Security hardening:
 *  - GET requests ALWAYS return 403 (tokens are never accepted via URL query strings
 *    so passphrases cannot leak via server logs, referrers, or browser history).
 *  - POST verifies the passphrase from `x-demo-token` header or JSON body using
 *    constant-time `crypto.timingSafeEqual`.
 *  - Fails closed (403) when `DEMO_WALLET_ACCESS_TOKEN` is unset.
 *  - Per-IP brute-force rate limit: 5 attempts per 15 minutes.
 */
export async function GET() {
  return NextResponse.json(
    { enabled: false, locked: true, publicKey: null, cluster: 'devnet' },
    { status: 403, headers: NO_STORE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit('demo-wallet-unlock', ip, 5, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { enabled: false, locked: true, publicKey: null, cluster: 'devnet', error: 'Too many unlock attempts. Retry later.' },
      {
        status: 429,
        headers: { ...NO_STORE_HEADERS, 'Retry-After': String(rl.retryAfterSec) },
      }
    );
  }

  const requiredToken = (process.env.DEMO_WALLET_ACCESS_TOKEN || '').trim();
  if (!requiredToken) {
    return NextResponse.json(
      { enabled: false, locked: true, publicKey: null, cluster: 'devnet' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  let provided = (req.headers.get('x-demo-token') || '').trim();
  if (!provided) {
    const parsed = await readJsonWithLimit(req, 1024);
    if (parsed.ok && parsed.data && typeof parsed.data === 'object') {
      const candidate = (parsed.data as { token?: unknown }).token;
      if (typeof candidate === 'string') provided = candidate.trim();
    }
  }

  if (!safeSecretEqual(provided, requiredToken)) {
    return NextResponse.json(
      { enabled: false, locked: true, publicKey: null, cluster: 'devnet' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const secret = (process.env.DEMO_WALLET_SECRET_KEY || '').trim();
  const publicKey = (process.env.DEMO_WALLET_PUBLIC_KEY || '').trim() || null;
  if (!secret) {
    return NextResponse.json(
      { enabled: false, locked: true, publicKey: null, cluster: 'devnet' },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { enabled: true, secretKey: secret, publicKey, cluster: 'devnet' },
    { headers: NO_STORE_HEADERS }
  );
}
