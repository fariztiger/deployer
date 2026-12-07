import type { Metadata } from 'next';
import Link from 'next/link';
import { Coins, Crown, KeyRound, Layers } from 'lucide-react';
import {
  fetchAccount,
  isValidAddress,
  rpcCall,
  type ScanCluster,
} from '@/lib/scanner/rpc';
import { CopyValue } from '@/components/scanner/CopyValue';
import {
  EmptyState,
  InfoRow,
  ScanCard,
  ScannerShell,
} from '@/components/scanner/ScannerShell';

export const dynamic = 'force-dynamic';

function resolveCluster(value?: string | string[]): ScanCluster {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'mainnet-beta' || raw === 'mainnet' ? 'mainnet-beta' : 'devnet';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ mint: string }>;
}): Promise<Metadata> {
  const { mint } = await params;
  return {
    title: `Token ${mint.slice(0, 10)}… · Sovereign Scanner`,
    description: 'SPL token detail inside the Sovereign Protocol terminal.',
  };
}

interface MintParsed {
  info?: {
    mintAuthority?: string | null;
    supply?: string;
    decimals?: number;
    isInitialized?: boolean;
    freezeAuthority?: string | null;
  };
}

export default async function TokenPage({
  params,
  searchParams,
}: {
  params: Promise<{ mint: string }>;
  searchParams: Promise<{ cluster?: string }>;
}) {
  const [{ mint }, query] = await Promise.all([params, searchParams]);
  const cluster = resolveCluster(query.cluster);
  const decoded = decodeURIComponent(mint);

  if (!isValidAddress(decoded)) {
    return (
      <ScannerShell cluster={cluster}>
        <ScanCard title="Token">
          <EmptyState message="That is not a valid token mint address." />
        </ScanCard>
      </ScannerShell>
    );
  }

  const [accountInfo, largest] = await Promise.all([
    fetchAccount(decoded, cluster),
    rpcCall<{ value: Array<{ address: string; amount: string; uiAmount: number | null }> }>(
      cluster,
      'getTokenLargestAccounts',
      [decoded],
    ),
  ]);

  // `data` is `{ program: 'spl-token', parsed: { info: {...} } }` for a mint.
  const parsed = (accountInfo?.value?.data as { parsed?: MintParsed } | undefined)?.parsed;
  const info = parsed?.info;
  const decimals = info?.decimals ?? 0;
  const supply = info?.supply ? Number(info.supply) / 10 ** decimals : null;
  const holders = (largest?.value ?? []).slice(0, 10);
  const supplyNum = supply ?? 0;

  return (
    <ScannerShell cluster={cluster}>
      <div className="space-y-3">
        <ScanCard
          title="SPL Token Mint"
          icon={<Coins className="h-3.5 w-3.5 text-[#B829EA]" />}
          right={
            info?.isInitialized !== false ? (
              <span className="rounded-full border border-[#14F195]/45 bg-[#14F195]/12 px-2 py-0.5 font-mono text-[10px] font-bold text-[#14F195]">
                INITIALIZED
              </span>
            ) : null
          }
        >
          <InfoRow label="Mint Address">
            <CopyValue value={decoded} tone="cyan" />
          </InfoRow>
          <InfoRow label="Program">
            <span className="font-mono text-xs text-slate-300">
              {accountInfo?.value?.owner ?? '—'}
            </span>
          </InfoRow>
          <InfoRow label="Total Supply">
            <span className="font-mono text-sm font-bold text-white">
              {supply === null ? '—' : supplyNum.toLocaleString('en-US', { maximumFractionDigits: 4 })}
            </span>
          </InfoRow>
          <InfoRow label="Decimals">
            <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-300">
              <Layers className="h-3 w-3 text-slate-500" />
              {info?.decimals ?? '—'}
            </span>
          </InfoRow>
          <InfoRow label="Mint Authority">
            {info?.mintAuthority ? (
              <Link
                href={`/scanner/account/${info.mintAuthority}?cluster=${cluster}`}
                className="font-mono text-xs text-[#00F0FF] hover:underline"
              >
                {info.mintAuthority}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono text-xs text-[#14F195]">
                <KeyRound className="h-3 w-3" />
                Revoked (fixed supply)
              </span>
            )}
          </InfoRow>
          <InfoRow label="Freeze Authority">
            {info?.freezeAuthority ? (
              <Link
                href={`/scanner/account/${info.freezeAuthority}?cluster=${cluster}`}
                className="font-mono text-xs text-[#ff8fa3] hover:underline"
              >
                {info.freezeAuthority}
              </Link>
            ) : (
              <span className="font-mono text-xs text-slate-400">None</span>
            )}
          </InfoRow>
        </ScanCard>

        <ScanCard title="Largest Holders" icon={<Crown className="h-3.5 w-3.5 text-[#14F195]" />}>
          {holders.length === 0 ? (
            <EmptyState message="No holder data returned for this mint." />
          ) : (
            <div className="space-y-1">
              {holders.map((row, i) => {
                const pct = supplyNum > 0 ? ((row.uiAmount ?? 0) / supplyNum) * 100 : 0;
                return (
                  <div
                    key={row.address}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-1.5"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-white/10 bg-white/[0.05] font-mono text-[9px] text-slate-400">
                        {i + 1}
                      </span>
                      <Link
                        href={`/scanner/account/${row.address}?cluster=${cluster}`}
                        className="truncate font-mono text-[11px] text-[#00F0FF] hover:underline"
                      >
                        {row.address}
                      </Link>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
                      <span className="text-white">
                        {(row.uiAmount ?? 0).toLocaleString('en-US', { maximumFractionDigits: 4 })}
                      </span>
                      <span className="text-slate-500">{pct.toFixed(2)}%</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </ScanCard>
      </div>
    </ScannerShell>
  );
}
