import type { Metadata } from 'next';
import { Connection, PublicKey } from '@solana/web3.js';
import { PmAmmClient } from '@pm-amm/sdk';
import { RPC_ENDPOINTS } from '@/lib/constants';
import { PM_AMM_DEVNET_MUSDC_MINT, PM_AMM_MAINNET_USDC_MINT, PM_AMM_PROGRAM_ID, decodeMarketAccount } from '@/lib/pmAmmHelpers';
import { summarizeTransaction } from '@/lib/scanner/transactionSummary';
import { fetchTransaction, isValidSignature, type ScanCluster } from '@/lib/scanner/rpc';
import { TxView } from '@/components/scanner/TxView';
import { ScannerShell } from '@/components/scanner/ScannerShell';

export const dynamic = 'force-dynamic';


async function fetchMarketContext(marketPda: string, cluster: ScanCluster) {
  try {
    const rpc = cluster === 'devnet'
      ? process.env.SOLANA_DEVNET_RPC_URL || RPC_ENDPOINTS.devnet[0]
      : process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL || RPC_ENDPOINTS['mainnet-beta'][0];
    const connection = new Connection(rpc, 'confirmed');
    const mint = cluster === 'devnet' ? PM_AMM_DEVNET_MUSDC_MINT : PM_AMM_MAINNET_USDC_MINT;
    const client = PmAmmClient.readOnly(connection, PM_AMM_PROGRAM_ID, mint);
    const publicKey = new PublicKey(marketPda);
    const market = await client.fetchMarket(publicKey);
    if (!market) return null;
    const decoded = decodeMarketAccount(publicKey, market);
    const [yesSupply, noSupply] = await Promise.all([
      connection.getTokenSupply(market.yesMint),
      connection.getTokenSupply(market.noMint),
    ]);
    return {
      name: decoded.name,
      publicKey: marketPda,
      yesMint: market.yesMint.toBase58(),
      noMint: market.noMint.toBase58(),
      yesPrice: decoded.yesPrice,
      noPrice: decoded.noPrice,
      yesSupply: yesSupply.value.uiAmountString ?? '0',
      noSupply: noSupply.value.uiAmountString ?? '0',
      unit: cluster === 'devnet' ? 'mUSDC' : 'USDC',
    };
  } catch {
    return null;
  }
}

function resolveCluster(value?: string | string[]): ScanCluster {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'mainnet-beta' || raw === 'mainnet' ? 'mainnet-beta' : 'devnet';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ signature: string }>;
}): Promise<Metadata> {
  const { signature } = await params;
  return {
    title: `Tx ${signature.slice(0, 10)}… · Sovereign Scanner`,
    description: 'On-chain transaction detail inside the Sovereign Protocol terminal.',
  };
}

export default async function TxPage({
  params,
  searchParams,
}: {
  params: Promise<{ signature: string }>;
  searchParams: Promise<{ cluster?: string }>;
}) {
  const [{ signature }, query] = await Promise.all([params, searchParams]);
  const cluster = resolveCluster(query.cluster);
  const decoded = decodeURIComponent(signature);

  const tx = isValidSignature(decoded)
    ? await fetchTransaction(decoded, cluster)
    : null;
  const summary = tx ? summarizeTransaction(tx) : null;
  const marketContext = summary?.marketPda
    ? await fetchMarketContext(summary.marketPda, cluster)
    : null;

  return (
    <ScannerShell cluster={cluster}>
      <TxView signature={decoded} tx={tx} cluster={cluster} summary={summary} marketContext={marketContext} />
    </ScannerShell>
  );
}
