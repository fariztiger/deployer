'use client';

import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';

/**
 * Restricted Judge / Hackathon Devnet Wallet Loader
 *
 * SECURITY & ISOLATION POLICY:
 *  1. NEVER shares localStorage keys with `pmAmmBurner.ts` (`sp-local-burner-v2`).
 *  2. NEVER auto-fetches `/api/demo/wallet` on page mount for public visitors.
 *  3. NEVER accepts passphrases from URL query strings (`?judge=` is stripped if present)
 *     and sends passphrases exclusively via POST `x-demo-token` header (never `?t=`).
 *  4. Stored ONLY in `sessionStorage` for the current tab, and purged on lock.
 *  5. Recommended default for judges: disposable local Devnet burner wallet (no shared key).
 */
const JUDGE_SECRET_SESSION_KEY = 'sp-judge-secret-v2';
const LEGACY_TOKEN_SESSION_KEY = 'sp-judge-token-v2';

/** Purge legacy shared keys from earlier iterations so Hackathon Wallet can never leak into Burner mode. */
const LEGACY_SHARED_KEYS = [
  'sp-hackathon-wallet-secret-v1',
  'sp-demo-source-v1',
  'tsp-pmamm-devnet-burner-v1',
];

function purgeLegacyLeak() {
  if (typeof window === 'undefined') return;
  for (const key of LEGACY_SHARED_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  // Remove deprecated ?judge= parameter from address bar without accepting it as auth
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('judge')) {
      url.searchParams.delete('judge');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
    window.sessionStorage.removeItem(LEGACY_TOKEN_SESSION_KEY);
  } catch {
    // ignore
  }
}

function decodeSecret(raw: string): Keypair | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    if (value.startsWith('[')) {
      const arr = JSON.parse(value) as number[];
      if (Array.isArray(arr) && arr.length === 64) {
        return Keypair.fromSecretKey(Uint8Array.from(arr));
      }
      return null;
    }
    const bytes = bs58.decode(value);
    if (bytes.length === 64) return Keypair.fromSecretKey(bytes);
    return null;
  } catch {
    return null;
  }
}

/** URL query tokens are intentionally disabled; returns empty string. */
export function getJudgeSessionToken(): string {
  purgeLegacyLeak();
  return '';
}

export function hasUnlockedJudgeSession(): boolean {
  if (typeof window === 'undefined') return false;
  purgeLegacyLeak();
  try {
    return Boolean(window.sessionStorage.getItem(JUDGE_SECRET_SESSION_KEY));
  } catch {
    return false;
  }
}

/** Explicitly unlock the Hackathon Demo Wallet via POST header (never URL query string). */
export async function unlockDemoWallet(password: string): Promise<Keypair | null> {
  const pw = password.trim();
  if (!pw) return null;
  purgeLegacyLeak();
  try {
    const res = await fetch('/api/demo/wallet', {
      method: 'POST',
      headers: {
        'x-demo-token': pw,
        'Content-Type': 'application/json',
      },
      body: '{}',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { enabled?: boolean; secretKey?: string };
    if (!data.enabled || !data.secretKey) return null;
    const kp = decodeSecret(data.secretKey);
    if (!kp) return null;
    try {
      window.sessionStorage.setItem(JUDGE_SECRET_SESSION_KEY, bs58.encode(kp.secretKey));
    } catch {
      // private browsing — still returns keypair in memory
    }
    return kp;
  } catch {
    return null;
  }
}

/** Lock and forget the Judge session in this tab. */
export function lockDemoWallet(): void {
  if (typeof window === 'undefined') return;
  purgeLegacyLeak();
  try {
    window.sessionStorage.removeItem(JUDGE_SECRET_SESSION_KEY);
    window.sessionStorage.removeItem(LEGACY_TOKEN_SESSION_KEY);
  } catch {
    // ignore
  }
}

/** Read the cached in-tab Judge keypair if previously unlocked via passphrase prompt. */
export async function loadJudgeKeypairIfUnlocked(): Promise<Keypair | null> {
  if (typeof window === 'undefined') return null;
  purgeLegacyLeak();
  try {
    const cached = window.sessionStorage.getItem(JUDGE_SECRET_SESSION_KEY);
    if (cached) {
      const kp = decodeSecret(cached);
      if (kp) return kp;
      window.sessionStorage.removeItem(JUDGE_SECRET_SESSION_KEY);
    }
  } catch {
    // ignore
  }
  return null;
}
