import { NextRequest, NextResponse } from 'next/server';
import { ClusterMode, RPC_ENDPOINTS } from '@/lib/constants';
import { checkRateLimit, getClientIp, readJsonWithLimit } from '@/lib/security';

export const dynamic = 'force-dynamic';

const MAX_BATCH_SIZE = 10;
const MAX_BODY_BYTES = 64 * 1024; // 64 KB
const RATE_LIMIT_PER_MIN = 120;

const ALLOWED_METHODS = new Set([
  'getAccountInfo',
  'getMultipleAccounts',
  'getProgramAccounts',
  'getBalance',
  'getTokenAccountBalance',
  'getTokenAccountsByOwner',
  'getTokenLargestAccounts',
  'getTokenSupply',
  'getLatestBlockhash',
  'getSlot',
  'getBlockHeight',
  'getEpochInfo',
  'getMinimumBalanceForRentExemption',
  'getRecentPrioritizationFees',
  'getFeeForMessage',
  'isBlockhashValid',
  'simulateTransaction',
  'sendTransaction',
  'requestAirdrop',
  'getSignatureStatuses',
  'getTransaction',
  'getSignaturesForAddress',
  'getHealth',
]);

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function getRpcCandidates(cluster: ClusterMode): string[] {
  const envRpc =
    cluster === 'devnet'
      ? process.env.SOLANA_DEVNET_RPC_URL
      : process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL;
  const list = envRpc ? [envRpc, ...RPC_ENDPOINTS[cluster]] : [...RPC_ENDPOINTS[cluster]];
  return Array.from(new Set(list.filter(Boolean)));
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      endpoint: '/api/rpc',
      limits: {
        maxBatchSize: MAX_BATCH_SIZE,
        maxBodyBytes: MAX_BODY_BYTES,
        rateLimitPerMin: RATE_LIMIT_PER_MIN,
        failoverMode: 'ordered_sequential',
      },
      configured: {
        mainnet: Boolean(process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL),
        devnet: Boolean(process.env.SOLANA_DEVNET_RPC_URL),
      },
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit('rpc-proxy', ip, RATE_LIMIT_PER_MIN, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        error: { code: -32029, message: 'RPC proxy rate limit exceeded. Please retry shortly.' },
        id: null,
      },
      {
        status: 429,
        headers: { ...CORS_HEADERS, 'Retry-After': String(rl.retryAfterSec) },
      }
    );
  }

  const clusterParam = req.nextUrl.searchParams.get('cluster');
  const cluster: ClusterMode = clusterParam === 'devnet' ? 'devnet' : 'mainnet-beta';

  const parsed = await readJsonWithLimit(req, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: CORS_HEADERS }
    );
  }

  const payload = parsed.data;
  const calls = Array.isArray(payload) ? payload : [payload];
  if (calls.length === 0 || calls.length > MAX_BATCH_SIZE) {
    return NextResponse.json(
      { error: `Batch size must be 1..${MAX_BATCH_SIZE}` },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  for (const item of calls) {
    if (!item || typeof item !== 'object') {
      return NextResponse.json(
        { error: 'Malformed JSON-RPC call object' },
        { status: 400, headers: CORS_HEADERS }
      );
    }
    const method = (item as { method?: unknown }).method;
    if (typeof method !== 'string' || !ALLOWED_METHODS.has(method)) {
      return NextResponse.json(
        { error: `RPC method not permitted: ${String(method)}` },
        { status: 403, headers: CORS_HEADERS }
      );
    }
    // Airdrops only exist on Devnet — never proxy them to mainnet-beta.
    if (method === 'requestAirdrop' && cluster !== 'devnet') {
      return NextResponse.json(
        { error: 'requestAirdrop is only available on the devnet cluster' },
        { status: 403, headers: CORS_HEADERS }
      );
    }
  }

  const candidates = getRpcCandidates(cluster);
  const bodyStr = JSON.stringify(payload);

  // Ordered sequential failover (avoids fanning out every call to all upstream providers concurrently)
  for (let i = 0; i < candidates.length; i += 1) {
    const endpoint = candidates[i];
    const timeoutMs = i === 0 ? 2500 : 1800;
    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyStr,
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!upstream.ok && (upstream.status === 429 || upstream.status >= 500)) {
        continue;
      }
      const contentType = upstream.headers.get('content-type') || '';
      const text = await upstream.text();
      if (!contentType.includes('application/json') && text.trim().startsWith('<')) {
        continue;
      }
      JSON.parse(text);
      return new NextResponse(text, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      });
    } catch {
      // Fail over to the next configured endpoint
    }
  }

  return NextResponse.json(
    {
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: `Solana ${cluster} RPC is temporarily unreachable.`,
      },
      id: (calls[0] as { id?: unknown })?.id ?? null,
    },
    { status: 200, headers: CORS_HEADERS }
  );
}
