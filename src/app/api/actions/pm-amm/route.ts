import { NextRequest, NextResponse } from 'next/server';
import { ComputeBudgetProgram, Connection, PublicKey, Transaction } from '@solana/web3.js';
import { swapAtaInstructions } from '@/lib/swapAtas';
import { PmAmmClient, SwapDirection, CU } from '@pm-amm/sdk';
import { RPC_ENDPOINTS } from '@/lib/constants';
import { getSiteOrigin } from '@/lib/siteOrigin';
import {
  PM_AMM_DEVNET_MUSDC_MINT,
  PM_AMM_MAINNET_USDC_MINT,
  PM_AMM_MARKET_DATA_SIZE,
  PM_AMM_PROGRAM_ID,
  decodeMarketAccount,
  minOutput,
  quoteSwap,
} from '@/lib/pmAmmHelpers';

export const dynamic = 'force-dynamic';

function buildActionHeaders(cluster: 'devnet' | 'mainnet-beta'): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
    'Access-Control-Expose-Headers': 'X-Action-Version, X-Blockchain-Ids',
    'X-Action-Version': '2.2.1',
    'X-Blockchain-Ids':
      cluster === 'devnet'
        ? 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1'
        : 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
  };
}

function getClusterConnection(cluster: 'devnet' | 'mainnet-beta'): Connection {
  const rpc =
    cluster === 'devnet'
      ? process.env.SOLANA_DEVNET_RPC_URL || RPC_ENDPOINTS.devnet[0]
      : process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL || RPC_ENDPOINTS['mainnet-beta'][0];
  return new Connection(rpc, 'confirmed');
}

class ExplicitMarketError extends Error {
  status: 400 | 404 | 503;
  constructor(status: 400 | 404 | 503, message: string) {
    super(message);
    this.status = status;
  }
}

async function resolveTargetMarket(
  client: PmAmmClient,
  requestedMarket: string | null
) {
  const trimmed = requestedMarket?.trim() || null;

  // Fail closed whenever a caller explicitly specifies ?market=<address>.
  // Never silently substitute a different market on invalid addresses or RPC errors.
  if (trimmed) {
    let pk: PublicKey;
    try {
      pk = new PublicKey(trimmed);
    } catch {
      throw new ExplicitMarketError(
        400,
        `Invalid requested pm-AMM market address: "${trimmed.slice(0, 64)}".`
      );
    }

    let acct;
    try {
      acct = await client.fetchMarket(pk);
    } catch {
      throw new ExplicitMarketError(
        503,
        `Could not fetch requested pm-AMM market ${pk.toBase58()} from Solana RPC. Please retry — refusing to substitute a different market.`
      );
    }

    if (!acct) {
      throw new ExplicitMarketError(
        404,
        `Requested pm-AMM market ${pk.toBase58()} was not found on this cluster.`
      );
    }

    return { pk, acct, decoded: decodeMarketAccount(pk, acct) };
  }

  // Only auto-select the highest-TVL active market when no explicit ?market= was provided.
  const all = await client.fetchAllMarkets(PM_AMM_MARKET_DATA_SIZE);
  const nowSecs = Math.floor(Date.now() / 1000);
  const active = all
    .map((m) => ({ pk: m.publicKey, acct: m.account, decoded: decodeMarketAccount(m.publicKey, m.account, nowSecs) }))
    .filter((m) => !m.decoded.resolved && !m.decoded.isExpired)
    .sort((a, b) => b.decoded.poolValueUsdc - a.decoded.poolValueUsdc);

  return active[0] ?? null;
}

export async function OPTIONS(req: NextRequest) {
  const cluster = req.nextUrl.searchParams.get('cluster') === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
  return new NextResponse(null, { status: 204, headers: buildActionHeaders(cluster) });
}

export async function GET(req: NextRequest) {
  const cluster = req.nextUrl.searchParams.get('cluster') === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
  const headers = buildActionHeaders(cluster);
  const requestedMarket = req.nextUrl.searchParams.get('market')?.trim() || null;

  try {
    const conn = getClusterConnection(cluster);
    const mint = cluster === 'devnet' ? PM_AMM_DEVNET_MUSDC_MINT : PM_AMM_MAINNET_USDC_MINT;
    const client = PmAmmClient.readOnly(conn, PM_AMM_PROGRAM_ID, mint);
    const target = await resolveTargetMarket(client, requestedMarket);

    const fwdHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const fwdProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
    const baseOrigin =
      fwdHost && !fwdHost.startsWith('0.0.0.0') && !fwdHost.startsWith('127.0.0.1')
        ? `${fwdProto}://${fwdHost}`
        : getSiteOrigin().replace(/\/+$/, '');

    if (!target) {
      return NextResponse.json(
        {
          type: 'action',
          icon: `${baseOrigin}/brand/blink-icon-800.png`,
          title: 'Sovereign Predict · $PREDICT pm-AMM (Devnet)',
          description:
            'No active open pm-AMM markets found right now. Create a permissionless market on Sovereign Predict!',
          label: 'Open Terminal',
          disabled: true,
        },
        { headers }
      );
    }

    const { decoded } = target;
    const yesPct = (decoded.yesPrice * 100).toFixed(1);
    const noPct = (decoded.noPrice * 100).toFixed(1);
    const marketParam = encodeURIComponent(decoded.publicKey);
    const unit = cluster === 'devnet' ? 'mUSDC' : 'USDC';
    const ogIconUrl =
      `${baseOrigin}/api/og?kind=pm-amm` +
      `&title=${encodeURIComponent(decoded.name)}` +
      `&yes=${yesPct}&no=${noPct}` +
      `&tvl=${encodeURIComponent(decoded.poolValueUsdc.toFixed(2))}` +
      `&unit=${encodeURIComponent(unit)}` +
      `&cluster=${cluster}`;

    return NextResponse.json(
      {
        type: 'action',
        icon: ogIconUrl,
        title: `${decoded.name} (${yesPct}% YES)`,
        description: `Trade live on-chain via $PREDICT Dynamic pm-AMM (${cluster.toUpperCase()}). Current odds: ${yesPct}% YES / ${noPct}% NO · Pool TVL: $${decoded.poolValueUsdc.toFixed(2)} ${unit} · Uniform LVR invariant.`,
        label: `Trade ${unit}`,
        links: {
          actions: [
            {
              type: 'transaction',
              label: `Buy YES · 5 ${unit}`,
              href: `/api/actions/pm-amm?cluster=${cluster}&market=${marketParam}&side=yes&amount=5`,
            },
            {
              type: 'transaction',
              label: `Buy YES · 25 ${unit}`,
              href: `/api/actions/pm-amm?cluster=${cluster}&market=${marketParam}&side=yes&amount=25`,
            },
            {
              type: 'transaction',
              label: `Buy NO · 5 ${unit}`,
              href: `/api/actions/pm-amm?cluster=${cluster}&market=${marketParam}&side=no&amount=5`,
            },
            {
              type: 'transaction',
              label: `Buy YES (Custom ${unit})`,
              href: `/api/actions/pm-amm?cluster=${cluster}&market=${marketParam}&side=yes&amount={amount}`,
              parameters: [
                {
                  name: 'amount',
                  label: `Amount in ${unit} (e.g. 10)`,
                  required: true,
                  type: 'number',
                },
              ],
            },
          ],
        },
      },
      { headers }
    );
  } catch (err) {
    if (err instanceof ExplicitMarketError) {
      return NextResponse.json(
        {
          type: 'action',
          icon: `${getSiteOrigin().replace(/\/+$/, '')}/brand/blink-icon-800.png`,
          title: 'Requested pm-AMM Market Unavailable',
          description: err.message,
          label: 'Market Unavailable',
          disabled: true,
          error: { message: err.message },
        },
        { status: err.status, headers }
      );
    }
    // For discovery calls (no explicit ?market=), render a disabled fallback card
    // instead of a raw 500 error if RPC is temporarily unreachable.
    return NextResponse.json(
      {
        type: 'action',
        icon: `${getSiteOrigin().replace(/\/+$/, '')}/brand/blink-icon-800.png`,
        title: 'Sovereign Predict · $PREDICT pm-AMM',
        description: `Live Devnet RPC is temporarily unreachable. Open the terminal to trade in one tap or retry in a moment.`,
        label: 'Open Terminal',
        disabled: true,
        links: {
          actions: [
            {
              type: 'external-link',
              label: 'Open Sovereign Predict',
              href: `${getSiteOrigin()}/`,
            },
          ],
        },
      },
      { status: 200, headers }
    );
  }
}

export async function POST(req: NextRequest) {
  const cluster = req.nextUrl.searchParams.get('cluster') === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
  const headers = buildActionHeaders(cluster);

  try {
    const body = (await req.json()) as { account?: string };
    if (!body?.account) {
      return NextResponse.json({ error: 'Missing account public key' }, { status: 400, headers });
    }

    const signer = new PublicKey(body.account);
    const side = req.nextUrl.searchParams.get('side') === 'no' ? 'no' : 'yes';
    const rawAmountFloat = Number(req.nextUrl.searchParams.get('amount') || '5');
    const amountUsdc = Number.isFinite(rawAmountFloat) && rawAmountFloat > 0 ? Math.min(rawAmountFloat, 10000) : 5;
    const amountRaw = Math.max(100_000, Math.floor(amountUsdc * 1e6));

    const conn = getClusterConnection(cluster);
    const mint = cluster === 'devnet' ? PM_AMM_DEVNET_MUSDC_MINT : PM_AMM_MAINNET_USDC_MINT;
    const client = PmAmmClient.readOnly(conn, PM_AMM_PROGRAM_ID, mint);
    const target = await resolveTargetMarket(client, req.nextUrl.searchParams.get('market'));

    if (!target) {
      return NextResponse.json({ error: 'Target pm-AMM market not found or expired' }, { status: 404, headers });
    }

    const { pk: marketPk, acct, decoded } = target;
    if (decoded.resolved || decoded.isExpired) {
      return NextResponse.json({ error: 'Market is already expired or resolved' }, { status: 400, headers });
    }

    const direction: SwapDirection = side === 'yes' ? 'usdcToYes' : 'usdcToNo';
    const quote = quoteSwap(acct, direction, amountRaw);
    const minOut = minOutput(quote, 200);

    const swapIx = await client.ix.swap({
      signer,
      market: marketPk,
      direction,
      amountIn: amountRaw,
      minOutput: minOut,
      creatorAuthority: acct.authority,
    });

    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
    const tx = new Transaction({
      feePayer: signer,
      blockhash,
      lastValidBlockHeight,
    }).add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
      ...swapAtaInstructions({
        signer,
        creator: acct.authority,
        collateralMint: acct.collateralMint,
        yesMint: acct.yesMint,
        noMint: acct.noMint,
      }),
      swapIx
    );

    const serialized = tx.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    });

    const unit = cluster === 'devnet' ? 'mUSDC' : 'USDC';
    return NextResponse.json(
      {
        type: 'transaction',
        transaction: serialized.toString('base64'),
        message: `Swap ${amountUsdc} ${unit} → est. ${(quote.out / 1e6).toFixed(2)} ${side.toUpperCase()} (min ${(minOut / 1e6).toFixed(2)} ${side.toUpperCase()}) on "${decoded.name}" [${marketPk.toBase58().slice(0, 6)}…${marketPk.toBase58().slice(-4)}]`,
      },
      { headers }
    );
  } catch (err) {
    if (err instanceof ExplicitMarketError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers });
    }
    return NextResponse.json(
      { error: 'Failed to build pm-AMM Blink transaction' },
      { status: 500, headers }
    );
  }
}
