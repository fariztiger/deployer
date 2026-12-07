import type { Metadata } from 'next';
import { fetchTransaction, isValidSignature, type ScanCluster } from '@/lib/scanner/rpc';
import { TxView } from '@/components/scanner/TxView';
import { ScannerShell } from '@/components/scanner/ScannerShell';

export const dynamic = 'force-dynamic';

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

  return (
    <ScannerShell cluster={cluster}>
      <TxView signature={decoded} tx={tx} cluster={cluster} />
    </ScannerShell>
  );
}
