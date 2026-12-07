import { NextRequest, NextResponse } from 'next/server';
import { Connection, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import { TREASURY_WALLET } from '@/lib/constants';
import {
  GENESIS_OG_MIN_SOL,
  OG_COMPLIANCE_NOTE,
  OG_UTILITY_FEATURES,
  OgTier,
  SCOUT_MIN_SOL,
} from '@/lib/ogPass';

export const dynamic = 'force-dynamic';

const SCAN_LIMIT = 40;

function sumSystemTransfersFromOwner(
  instructions: readonly unknown[],
  ownerAddr: string,
  treasuryAddr: string
): number {
  let totalLamports = 0;
  for (const rawIx of instructions) {
    if (!rawIx || typeof rawIx !== 'object') continue;
    const ix = rawIx as {
      program?: string;
      parsed?: { type?: string; info?: { source?: string; destination?: string; lamports?: number } };
    };
    if (ix.program === 'system' && ix.parsed?.type === 'transfer') {
      const info = ix.parsed.info;
      if (info?.source === ownerAddr && info?.destination === treasuryAddr) {
        totalLamports += Number(info.lamports) || 0;
      }
    }
  }
  return totalLamports;
}

export async function GET(req: NextRequest) {
  const walletParam = req.nextUrl.searchParams.get('wallet')?.trim();
  const collectionMint = (process.env.OG_PASS_COLLECTION_MINT || '').trim();

  if (!walletParam) {
    return NextResponse.json(
      { ok: false, error: 'Missing wallet query parameter' },
      { status: 400 }
    );
  }

  let owner: PublicKey;
  try {
    owner = new PublicKey(walletParam);
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid Solana address' }, { status: 400 });
  }

  const rpcUrl =
    process.env.SOLANA_RPC_URL ||
    process.env.SOLANA_DEVNET_RPC_URL ||
    'https://api.devnet.solana.com';
  const ownerAddr = owner.toBase58();
  const treasury = new PublicKey(TREASURY_WALLET);
  const treasuryAddr = treasury.toBase58();

  let cumulativeLamports = 0;
  let scannedSignatures = 0;
  let metaplexCoreAssetId: string | null = null;
  let dasChecked = false;
  let dasFailed = false;

  // 1. Optional Metaplex Core collection check via Helius DAS getAssetsByOwner
  if (collectionMint && rpcUrl.includes('helius')) {
    dasChecked = true;
    try {
      const dasRes = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 'og-das-check',
          method: 'getAssetsByOwner',
          params: { ownerAddress: ownerAddr, page: 1, limit: 50 },
        }),
        signal: AbortSignal.timeout(4500),
      });
      if (dasRes.ok) {
        const dasJson = (await dasRes.json()) as {
          result?: {
            items?: Array<{
              id: string;
              grouping?: Array<{ group_key: string; group_value: string }>;
            }>;
          };
        };
        const match = dasJson.result?.items?.find((item) =>
          item.grouping?.some(
            (g) => g.group_key === 'collection' && g.group_value === collectionMint
          )
        );
        if (match) metaplexCoreAssetId = match.id;
      } else {
        dasFailed = true;
      }
    } catch {
      dasFailed = true;
    }
  }

  // 2. Inspect latest confirmed signatures (distinguishing RPC failure from genuine zero)
  try {
    const conn = new Connection(rpcUrl, 'confirmed');
    const sigs = await conn.getSignaturesForAddress(treasury, { limit: SCAN_LIMIT });
    scannedSignatures = sigs.length;

    if (sigs.length > 0) {
      const parsedTxs = await conn.getParsedTransactions(
        sigs.map((s) => s.signature),
        { maxSupportedTransactionVersion: 0 }
      );

      for (const tx of parsedTxs) {
        if (!tx || tx.meta?.err) continue;
        cumulativeLamports += sumSystemTransfersFromOwner(
          tx.transaction.message.instructions,
          ownerAddr,
          treasuryAddr
        );
        if (Array.isArray(tx.meta?.innerInstructions)) {
          for (const inner of tx.meta.innerInstructions) {
            cumulativeLamports += sumSystemTransfersFromOwner(
              inner.instructions,
              ownerAddr,
              treasuryAddr
            );
          }
        }
      }
    }
  } catch {
    // Distinguish unavailable RPC from a genuine NONE / 0 SOL balance
    return NextResponse.json(
      {
        ok: false,
        unavailable: true,
        wallet: ownerAddr,
        error: 'Solana RPC temporarily unavailable — OG pass status could not be verified.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const cumulativeSol = cumulativeLamports / LAMPORTS_PER_SOL;
  const incomplete = scannedSignatures >= SCAN_LIMIT || dasFailed;

  let tier: OgTier = 'NONE';
  if (metaplexCoreAssetId || cumulativeSol >= GENESIS_OG_MIN_SOL) {
    tier = 'GENESIS_OG';
  } else if (cumulativeSol >= SCOUT_MIN_SOL) {
    tier = 'SCOUT';
  }

  return NextResponse.json(
    {
      ok: true,
      unavailable: false,
      incomplete,
      scannedSignatures,
      scanLimit: SCAN_LIMIT,
      dasChecked,
      dasFailed,
      wallet: ownerAddr,
      tier,
      cumulativeSol: Number(cumulativeSol.toFixed(4)),
      metaplexCoreAssetId,
      unlockedFeatures: tier === 'GENESIS_OG' ? OG_UTILITY_FEATURES : [],
      complianceCopy: OG_COMPLIANCE_NOTE,
      note: incomplete
        ? `Windowed scan covers only the most recent ${SCAN_LIMIT} treasury transactions; advisory only, not authoritative for financial entitlements.`
        : 'Advisory check of parsed system transfer sources; not authoritative for financial entitlements.',
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
