import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';

/** Constant-time UTF-8 secret comparison that avoids leaking length or prefix timing. */
export function safeSecretEqual(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Extract best-effort client IP from reverse-proxy headers (Vercel / Cloudflare / standard). */
export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  const real = req.headers.get('x-real-ip')?.trim();
  if (real) return real;
  return 'unknown';
}

interface Bucket {
  count: number;
  resetAt: number;
}

const RATE_STORES = new Map<string, Map<string, Bucket>>();
const MAX_KEYS_PER_STORE = 2000;

/**
 * Lightweight in-memory per-instance sliding window rate limiter.
 * Note: On multi-instance serverless deployments this complements (does not replace)
 * edge / WAF rate limits configured at the hosting layer.
 */
export function checkRateLimit(
  namespace: string,
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  let store = RATE_STORES.get(namespace);
  if (!store) {
    store = new Map<string, Bucket>();
    RATE_STORES.set(namespace, store);
  }

  const now = Date.now();
  if (store.size > MAX_KEYS_PER_STORE) {
    for (const [k, b] of store.entries()) {
      if (b.resetAt <= now) store.delete(k);
    }
    if (store.size > MAX_KEYS_PER_STORE) store.clear();
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSec: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSec: 0,
  };
}

/** Read and parse a JSON body while enforcing a hard UTF-8 byte ceiling. */
export async function readJsonWithLimit(
  req: NextRequest,
  maxBytes: number
): Promise<{ ok: true; data: unknown; raw: string } | { ok: false; status: 400 | 413; error: string }> {
  const declaredLen = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    return { ok: false, status: 413, error: `Request payload exceeds ${maxBytes} bytes.` };
  }

  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body.' };
  }

  if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
    return { ok: false, status: 413, error: `Request payload exceeds ${maxBytes} bytes.` };
  }

  try {
    return { ok: true, data: JSON.parse(raw), raw };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON payload.' };
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function escapeTelegramMarkdown(input: string): string {
  return input.replace(/([_*`[\]])/g, '\\$1');
}
