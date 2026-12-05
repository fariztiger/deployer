/**
 * Explorer deep links, so every "confirmed" claim in the UI is checkable.
 *
 * These point at our own Sovereign Scanner (`/scanner/...`) rather than a
 * third-party explorer, so demos stay on-brand and never load an external UI.
 * The scanner is a thin read-only view over the same JSON-RPC the app already
 * uses — see `src/lib/scanner/rpc.ts`.
 */

export type TxCluster = 'devnet' | 'mainnet-beta';

function scanCluster(cluster: TxCluster): string {
  return cluster === 'devnet' ? 'devnet' : 'mainnet-beta';
}

/** In-app transaction view. */
export function scannerTx(signature: string, cluster: TxCluster = 'devnet'): string {
  return `/scanner/tx/${encodeURIComponent(signature)}?cluster=${scanCluster(cluster)}`;
}

/** In-app account view. */
export function scannerAccount(address: string, cluster: TxCluster = 'devnet'): string {
  return `/scanner/account/${encodeURIComponent(address)}?cluster=${scanCluster(cluster)}`;
}

/** In-app token mint view. */
export function scannerToken(mint: string, cluster: TxCluster = 'devnet'): string {
  return `/scanner/token/${encodeURIComponent(mint)}?cluster=${scanCluster(cluster)}`;
}

/* ------------------------------------------------------------------ *
 * Back-compat aliases.
 *
 * The components were written against the old Solscan helpers. They now
 * resolve to the Sovereign Scanner so every existing call site is rebranded
 * without touching each component's JSX.
 * ------------------------------------------------------------------ */

/** @deprecated Use `scannerTx` — kept so existing call sites stay in-brand. */
export const solscanTx = scannerTx;

/** @deprecated Use `scannerAccount` — kept so existing call sites stay in-brand. */
export const solscanAccount = scannerAccount;

/** `5Kd3…9xQp` — enough to eyeball, not enough to wrap. */
export function shortSignature(signature: string): string {
  if (signature.length <= 12) return signature;
  return `${signature.slice(0, 6)}…${signature.slice(-6)}`;
}
