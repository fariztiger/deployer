import { NextRequest, NextResponse } from 'next/server';
import { fetchSolscanJson } from '@/lib/solscan';

/**
 * Per-mint response cache.
 *
 * This endpoint costs up to 6 upstream calls (RugCheck + 2 RPC + 3 Solscan)
 * per hit, and the screener table can ask for a dozen mints as the user
 * expands rows. Without a cache that burns the Solscan quota in minutes and
 * starts returning nulls — which is exactly the "less data" regression we
 * are trying to avoid. 60s is short enough that holder data stays current.
 */
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { at: number; body: Record<string, unknown> }>();

export async function GET(req: NextRequest) {
  const mint = (req.nextUrl.searchParams.get('mint') || '').trim();
  if (!mint || mint.length < 32 || mint.length > 48) {
    return NextResponse.json({ ok: false, error: 'Invalid Solana mint' }, { status: 400 });
  }

  const cached = cache.get(mint);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return NextResponse.json(
      { ...cached.body, cached: true },
      { headers: { 'X-Scanner-Cache': 'HIT' } },
    );
  }

  try {
    const rpcUrl = process.env.SOLANA_RPC_URL || process.env.SOLANA_DEVNET_RPC_URL;

    const [rugRes, largestRes, supplyRes, solscanMeta, solscanHolders, solscanActivities] =
      await Promise.allSettled([
        fetch(`https://api.rugcheck.xyz/v1/tokens/${encodeURIComponent(mint)}/report/summary`, {
          signal: AbortSignal.timeout(3000),
        }),
        rpcUrl
          ? fetch(rpcUrl, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                jsonrpc: '2.0',
                id: 1,
                method: 'getTokenLargestAccounts',
                params: [mint],
              }),
              signal: AbortSignal.timeout(2500),
            })
          : Promise.reject(new Error('No RPC')),
        rpcUrl
          ? fetch(rpcUrl, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                jsonrpc: '2.0',
                id: 2,
                method: 'getTokenSupply',
                params: [mint],
              }),
              signal: AbortSignal.timeout(2500),
            })
          : Promise.reject(new Error('No RPC')),
        fetchSolscanJson<{
          data?: { holder?: number; creator?: string; supply?: string; decimals?: number };
        }>(`/token/meta?address=${encodeURIComponent(mint)}`),
        fetchSolscanJson<{
          data?: { items?: Array<{ amount?: number; decimals?: number }> };
        }>(`/token/holders?address=${encodeURIComponent(mint)}&page=1&page_size=11`),
        fetchSolscanJson<{
          data?: Array<{
            trans_id?: string;
            block_time?: number;
            activity_type?: string;
            from_address?: string;
            value?: number;
          }>;
        }>(
          `/token/defi/activities?address=${encodeURIComponent(mint)}&page=1&page_size=10&sort_by=block_time&sort_order=desc`
        ),
      ]);

    const rugSummary =
      rugRes.status === 'fulfilled' && rugRes.value.ok
        ? ((await rugRes.value.json()) as { score?: number; risks?: Array<{ name?: string; level?: string }> })
        : null;

    let top10HoldersPct: number | null = null;
    if (
      largestRes.status === 'fulfilled' &&
      largestRes.value.ok &&
      supplyRes.status === 'fulfilled' &&
      supplyRes.value.ok
    ) {
      const largestJson = (await largestRes.value.json()) as {
        result?: { value?: Array<{ uiAmount?: number }> };
      };
      const supplyJson = (await supplyRes.value.json()) as {
        result?: { value?: { uiAmount?: number } };
      };
      const total = supplyJson?.result?.value?.uiAmount || 0;
      const accounts = largestJson?.result?.value || [];
      if (total > 0 && accounts.length > 1) {
        const sum = accounts.slice(1, 11).reduce((a, b) => a + (b.uiAmount || 0), 0);
        top10HoldersPct = Math.min(100, Number(((sum / total) * 100).toFixed(1)));
      }
    }

    let holderCount: number | null = null;
    let creator: string | null = null;
    let solscanEnriched = false;
    let recentDefiSwaps = 0;

    if (solscanMeta.status === 'fulfilled' && solscanMeta.value?.data) {
      const meta = solscanMeta.value.data;
      if (typeof meta.holder === 'number') {
        holderCount = meta.holder;
        solscanEnriched = true;
      }
      if (meta.creator) {
        creator = meta.creator;
        solscanEnriched = true;
      }

      if (top10HoldersPct === null && solscanHolders.status === 'fulfilled' && solscanHolders.value?.data?.items) {
        const items = solscanHolders.value.data.items;
        const rawSupply = Number(meta.supply || 0);
        const decimals = Number(meta.decimals ?? 6);
        const uiSupply = rawSupply > 0 ? rawSupply / Math.pow(10, decimals) : 0;
        if (uiSupply > 0 && items.length > 1) {
          const sum = items.slice(1, 11).reduce((acc, it) => {
            const d = Number(it.decimals ?? decimals);
            return acc + Number(it.amount || 0) / Math.pow(10, d);
          }, 0);
          top10HoldersPct = Math.min(100, Number(((sum / uiSupply) * 100).toFixed(1)));
          solscanEnriched = true;
        }
      }
    }

    if (solscanActivities.status === 'fulfilled' && Array.isArray(solscanActivities.value?.data)) {
      recentDefiSwaps = solscanActivities.value.data.length;
      if (recentDefiSwaps > 0) solscanEnriched = true;
    }

    const body = {
      ok: Boolean(rugSummary || top10HoldersPct !== null || solscanEnriched),
      mint,
      top10HoldersPct,
      holderCount,
      creator,
      recentDefiSwaps,
      solscanEnriched,
      rugScore: rugSummary?.score ?? null,
      rugRisks: rugSummary?.risks?.slice(0, 4) ?? [],
    };

    // Only cache successful, non-empty enrichments — a failed lookup must be
    // retried rather than pinned for a minute.
    if (body.ok) {
      cache.set(mint, { at: Date.now(), body });
      // Bound the map so a long-running lambda cannot leak memory.
      if (cache.size > 500) {
        const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
        if (oldest) cache.delete(oldest[0]);
      }
    }

    return NextResponse.json(body, { headers: { 'X-Scanner-Cache': 'MISS' } });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      mint,
      error: err instanceof Error ? err.message : 'Enrichment unavailable',
    });
  }
}
