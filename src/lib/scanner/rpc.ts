import bs58 from 'bs58';

/**
 * Server-side Solana RPC helper for the Sovereign Scanner.
 *
 * Mirrors the candidate-failover logic in `/api/rpc` but runs on the server so
 * the scanner pages can render fully-formed HTML (important for demo recordings
 * where a flash of "loading" looks broken).
 */

export type ScanCluster = 'devnet' | 'mainnet-beta';

const ENDPOINTS: Record<ScanCluster, string[]> = {
  'mainnet-beta': [
    'https://solana-rpc.publicnode.com',
    'https://api.mainnet-beta.solana.com',
    'https://rpc.ankr.com/solana',
  ],
  devnet: [
    'https://api.devnet.solana.com',
    'https://solana-devnet-rpc.publicnode.com',
  ],
};

function endpointsFor(cluster: ScanCluster): string[] {
  const envUrl =
    cluster === 'devnet'
      ? process.env.SOLANA_DEVNET_RPC_URL
      : process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL;
  const list = envUrl ? [envUrl, ...ENDPOINTS[cluster]] : [...ENDPOINTS[cluster]];
  return Array.from(new Set(list.filter(Boolean)));
}

interface RpcEnvelope<T> {
  result?: T;
  error?: { code?: number; message?: string };
}

/**
 * One JSON-RPC call with endpoint failover. Returns `null` when every
 * candidate fails, so callers can render a graceful empty state instead of
 * throwing a 500 into a demo recording.
 */
export async function rpcCall<T>(
  cluster: ScanCluster,
  method: string,
  params: unknown[],
  timeoutMs = 6000,
): Promise<T | null> {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });

  for (const endpoint of endpointsFor(cluster)) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as RpcEnvelope<T>;
      if (json.error) continue;
      if (json.result !== undefined && json.result !== null) return json.result;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * Shapes we actually consume
 * ------------------------------------------------------------------ */

export interface ParsedInstruction {
  program?: string;
  programId?: string;
  parsed?: { type?: string; info?: Record<string, unknown> };
  accounts?: string[];
  data?: string;
  stackHeight?: number | null;
  innerInstructions?: ParsedInstruction[];
}

export interface TokenBalanceEntry {
  accountIndex: number;
  mint: string;
  owner?: string;
  uiTokenAmount: { amount: string; decimals: number; uiAmount: number | null };
}

export interface ScanTransaction {
  slot: number;
  blockTime: number | null;
  version?: number | 'legacy';
  transaction: {
    signatures: string[];
    message: {
      accountKeys: Array<{
        pubkey: string;
        signer: boolean;
        writable: boolean;
        source?: string;
      }>;
      recentBlockhash: string;
      instructions: ParsedInstruction[];
    };
  };
  meta: {
    err: unknown | null;
    fee: number;
    preBalances: number[];
    postBalances: number[];
    preTokenBalances?: TokenBalanceEntry[];
    postTokenBalances?: TokenBalanceEntry[];
    logMessages?: string[];
    innerInstructions?: Array<{ index: number; instructions: ParsedInstruction[] }>;
    computeUnitsConsumed?: number;
    loadedAddresses?: { writable: string[]; readonly: string[] };
  } | null;
}

export async function fetchTransaction(
  signature: string,
  cluster: ScanCluster,
): Promise<ScanTransaction | null> {
  return rpcCall<ScanTransaction>(cluster, 'getTransaction', [
    signature,
    {
      encoding: 'jsonParsed',
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    },
  ]);
}

export interface SignatureInfo {
  signature: string;
  slot: number;
  blockTime: number | null;
  err: unknown | null;
  memo: string | null;
}

export async function fetchSignatures(
  address: string,
  cluster: ScanCluster,
  limit = 15,
): Promise<SignatureInfo[]> {
  const result = await rpcCall<SignatureInfo[]>(cluster, 'getSignaturesForAddress', [
    address,
    { limit },
  ]);
  return result ?? [];
}

export async function fetchBalance(
  address: string,
  cluster: ScanCluster,
): Promise<number | null> {
  const result = await rpcCall<{ value: number }>(cluster, 'getBalance', [address]);
  const lamports = result?.value;
  return typeof lamports === 'number' && Number.isFinite(lamports) ? lamports / 1e9 : null;
}

export interface ParsedAccountInfo {
  context: { slot: number };
  value: {
    lamports: number;
    owner: string;
    executable: boolean;
    rentEpoch: number;
    data: unknown;
    space?: number;
  } | null;
}

export async function fetchAccount(
  address: string,
  cluster: ScanCluster,
): Promise<ParsedAccountInfo | null> {
  return rpcCall<ParsedAccountInfo>(cluster, 'getAccountInfo', [
    address,
    { encoding: 'jsonParsed' },
  ]);
}

export interface TokenHolding {
  mint: string;
  amount: number;
  decimals: number;
  tokenAccount: string;
}

/** SPL token balances for a wallet, flattened into something renderable. */
export async function fetchTokenHoldings(
  address: string,
  cluster: ScanCluster,
): Promise<TokenHolding[]> {
  const result = await rpcCall<{
    value: Array<{
      pubkey: string;
      account: {
        data: {
          parsed?: {
            info?: {
              mint?: string;
              tokenAmount?: { uiAmount: number | null; decimals: number };
            };
          };
        };
      };
    }>;
  }>(cluster, 'getTokenAccountsByOwner', [
    address,
    { programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' },
    { encoding: 'jsonParsed' },
  ]);

  if (!result?.value) return [];
  return result.value
    .map((entry) => {
      const info = entry.account?.data?.parsed?.info;
      const mint = info?.mint;
      if (!mint) return null;
      return {
        mint,
        amount: info?.tokenAmount?.uiAmount ?? 0,
        decimals: info?.tokenAmount?.decimals ?? 0,
        tokenAccount: entry.pubkey,
      } satisfies TokenHolding;
    })
    .filter((v): v is TokenHolding => v !== null && v.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 20);
}

/**
 * Solana keys are 32 bytes and signatures are 64 bytes. Base58 is not
 * one-char-per-byte, so a length regex is wrong in both directions: a 32-byte
 * key encodes to 32–44 chars, a 64-byte signature to 86–88. Decoding and
 * checking the byte length is the only reliable test.
 */
function base58ByteLength(value: string): number | null {
  try {
    return bs58.decode(value).length;
  } catch {
    return null;
  }
}

export function isValidSignature(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 80 || trimmed.length > 90) return false;
  return base58ByteLength(trimmed) === 64;
}

export function isValidAddress(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 32 || trimmed.length > 44) return false;
  return base58ByteLength(trimmed) === 32;
}

/** Best-effort SOL delta per account index, excluding the fee on the fee payer. */
export function solDeltas(tx: ScanTransaction): Array<{ pubkey: string; delta: number }> {
  if (!tx.meta) return [];
  const keys = tx.transaction.message.accountKeys;
  return keys
    .map((key, i) => {
      const pre = tx.meta?.preBalances?.[i] ?? 0;
      const post = tx.meta?.postBalances?.[i] ?? 0;
      // postBalances - preBalances already nets out the fee for the payer,
      // so no adjustment is needed — adding the fee back would be wrong.
      const delta = (post - pre) / 1e9;
      return { pubkey: key.pubkey, delta: Number(delta.toFixed(9)) };
    })
    .filter((row) => Math.abs(row.delta) > 1e-9);
}

export interface TokenDelta {
  mint: string;
  owner: string | null;
  delta: number;
  decimals: number;
}

/** SPL balance movement derived from pre/post token balance snapshots. */
export function tokenDeltas(tx: ScanTransaction): TokenDelta[] {
  if (!tx.meta) return [];
  const pre = new Map<string, TokenBalanceEntry>();
  for (const entry of tx.meta.preTokenBalances ?? []) {
    pre.set(`${entry.accountIndex}:${entry.mint}`, entry);
  }
  const out: TokenDelta[] = [];
  const seen = new Set<string>();

  for (const post of tx.meta.postTokenBalances ?? []) {
    const key = `${post.accountIndex}:${post.mint}`;
    seen.add(key);
    const before = pre.get(key);
    const beforeAmount = before
      ? Number(before.uiTokenAmount.amount)
      : 0;
    const afterAmount = Number(post.uiTokenAmount.amount);
    const delta = (afterAmount - beforeAmount) / 10 ** post.uiTokenAmount.decimals;
    if (Math.abs(delta) > 1e-9) {
      out.push({
        mint: post.mint,
        owner: post.owner ?? null,
        delta: Number(delta.toFixed(9)),
        decimals: post.uiTokenAmount.decimals,
      });
    }
  }

  // Accounts that existed before and were fully closed
  for (const [key, before] of pre) {
    if (seen.has(key)) continue;
    const amount = Number(before.uiTokenAmount.amount) / 10 ** before.uiTokenAmount.decimals;
    if (Math.abs(amount) > 1e-9) {
      out.push({
        mint: before.mint,
        owner: before.owner ?? null,
        delta: -Number(amount.toFixed(9)),
        decimals: before.uiTokenAmount.decimals,
      });
    }
  }

  return out;
}
