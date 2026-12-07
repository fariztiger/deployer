import Link from 'next/link';
import {
  CheckCircle2,
  CircleSlash,
  Coins,
  History,
  Wallet,
  XCircle,
} from 'lucide-react';
import type { ParsedAccountInfo, SignatureInfo, TokenHolding } from '@/lib/scanner/rpc';
import { CopyValue } from './CopyValue';
import { EmptyState, InfoRow, ScanCard } from './ScannerShell';

function shortKey(key: string, head = 6, tail = 6): string {
  if (key.length <= head + tail + 1) return key;
  return `${key.slice(0, head)}…${key.slice(-tail)}`;
}

function formatUtc(blockTime: number | null): string {
  if (!blockTime) return '—';
  return `${new Date(blockTime * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}

function fmtAmount(value: number): string {
  if (value >= 1000) return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (value >= 1) return value.toFixed(4);
  return value.toFixed(6);
}

export function AccountView({
  address,
  cluster,
  account,
  balance,
  signatures,
  holdings,
}: {
  address: string;
  cluster: string;
  account: ParsedAccountInfo | null;
  balance: number | null;
  signatures: SignatureInfo[];
  holdings: TokenHolding[];
}) {
  const info = account?.value ?? null;
  const isWallet = (info?.owner ?? '').startsWith('11111111');

  return (
    <div className="space-y-3">
      <ScanCard
        title={isWallet ? 'Wallet' : 'Account'}
        icon={<Wallet className="h-3.5 w-3.5 text-[#00F0FF]" />}
        right={
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-300">
            {isWallet ? 'System-owned wallet' : 'Program-owned account'}
          </span>
        }
      >
        <InfoRow label="Address">
          <CopyValue value={address} />
        </InfoRow>
        <InfoRow label="SOL Balance">
          <span className="font-mono text-sm font-bold text-white">
            {balance === null || !Number.isFinite(balance) ? 'Unavailable' : `${balance.toFixed(9)} SOL`}
          </span>
        </InfoRow>
        <InfoRow label="Owner Program">
          {info ? (
            <Link
              href={`/scanner/account/${info.owner}?cluster=${cluster}`}
              className="font-mono text-xs text-[#00F0FF] hover:underline"
            >
              {info.owner}
            </Link>
          ) : (
            <span className="font-mono text-xs text-slate-500">—</span>
          )}
        </InfoRow>
        {info && (
          <>
            <InfoRow label="Executable">
              <span className="font-mono text-xs text-slate-300">
                {info.executable ? 'true' : 'false'}
              </span>
            </InfoRow>
            <InfoRow label="Rent Epoch">
              <span className="font-mono text-xs text-slate-300">{info.rentEpoch}</span>
            </InfoRow>
          </>
        )}
        {!info && (
          <InfoRow label="Status">
            <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-400">
              <CircleSlash className="h-3 w-3" />
              Account not found on {cluster}
            </span>
          </InfoRow>
        )}
      </ScanCard>

      {holdings.length > 0 && (
        <ScanCard title="Token Holdings" icon={<Coins className="h-3.5 w-3.5 text-[#B829EA]" />}>
          <div className="space-y-1">
            {holdings.map((row) => (
              <div
                key={row.tokenAccount}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-1.5"
              >
                <Link
                  href={`/scanner/token/${row.mint}?cluster=${cluster}`}
                  className="font-mono text-[11px] text-[#e5a8ff] hover:underline"
                >
                  {shortKey(row.mint, 8, 6)}
                </Link>
                <span className="font-mono text-[11px] font-bold text-white">
                  {fmtAmount(row.amount)}
                </span>
              </div>
            ))}
          </div>
        </ScanCard>
      )}

      <ScanCard title="Recent Transactions" icon={<History className="h-3.5 w-3.5 text-[#00F0FF]" />}>
        {signatures.length === 0 ? (
          <EmptyState message="No recent signatures for this account." />
        ) : (
          <div className="space-y-1">
            {signatures.map((sig) => (
              <Link
                key={sig.signature}
                href={`/scanner/tx/${sig.signature}?cluster=${cluster}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/20 px-2.5 py-1.5 transition hover:border-[#00F0FF]/35 hover:bg-[#00F0FF]/[0.06]"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {sig.err ? (
                    <XCircle className="h-3 w-3 shrink-0 text-[#ff8fa3]" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-[#14F195]" />
                  )}
                  <span className="truncate font-mono text-[11px] text-[#00F0FF]">
                    {shortKey(sig.signature, 14, 10)}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-slate-500">
                  {formatUtc(sig.blockTime)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </ScanCard>
    </div>
  );
}
