import type { Metadata } from 'next';
import {
  fetchAccount,
  fetchBalance,
  fetchSignatures,
  fetchTokenHoldings,
  isValidAddress,
  type ScanCluster,
} from '@/lib/scanner/rpc';
import { AccountView } from '@/components/scanner/AccountView';
import { ScannerShell, ScanCard, EmptyState } from '@/components/scanner/ScannerShell';

export const dynamic = 'force-dynamic';

function resolveCluster(value?: string | string[]): ScanCluster {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'mainnet-beta' || raw === 'mainnet' ? 'mainnet-beta' : 'devnet';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ address: string }>;
}): Promise<Metadata> {
  const { address } = await params;
  return {
    title: `Account ${address.slice(0, 10)}… · Sovereign Scanner`,
    description: 'On-chain account detail inside the Sovereign Protocol terminal.',
  };
}

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ address: string }>;
  searchParams: Promise<{ cluster?: string }>;
}) {
  const [{ address }, query] = await Promise.all([params, searchParams]);
  const cluster = resolveCluster(query.cluster);
  const decoded = decodeURIComponent(address);

  if (!isValidAddress(decoded)) {
    return (
      <ScannerShell cluster={cluster}>
        <ScanCard title="Account">
          <EmptyState message="That is not a valid Solana address." />
        </ScanCard>
      </ScannerShell>
    );
  }

  // Fan out — independent calls, so run them together.
  const [account, balance, signatures, holdings] = await Promise.all([
    fetchAccount(decoded, cluster),
    fetchBalance(decoded, cluster),
    fetchSignatures(decoded, cluster),
    fetchTokenHoldings(decoded, cluster),
  ]);

  return (
    <ScannerShell cluster={cluster}>
      <AccountView
        address={decoded}
        cluster={cluster}
        account={account}
        balance={balance}
        signatures={signatures}
        holdings={holdings}
      />
    </ScannerShell>
  );
}
