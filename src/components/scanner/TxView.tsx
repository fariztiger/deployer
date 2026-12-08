import Link from 'next/link';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Blocks,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  XCircle,
} from 'lucide-react';
import type { ScanTransaction } from '@/lib/scanner/rpc';
import type { TransactionSummary } from '@/lib/scanner/transactionSummary';
import { solDeltas, tokenDeltas } from '@/lib/scanner/rpc';
import { CopyValue } from './CopyValue';
import { EmptyState, InfoRow, ScanCard } from './ScannerShell';

function formatUtc(blockTime: number | null): string {
  if (!blockTime) return '—';
  const d = new Date(blockTime * 1000);
  const date = d.toISOString().slice(0, 10);
  const time = d.toISOString().slice(11, 19);
  return `${time} ${date} (UTC)`;
}

function relativeTime(blockTime: number | null): string {
  if (!blockTime) return '';
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000 - blockTime));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function shortKey(key: string, head = 6, tail = 6): string {
  if (key.length <= head + tail + 1) return key;
  return `${key.slice(0, head)}…${key.slice(-tail)}`;
}

function fmtAmount(value: number, decimals = 4): string {
  const abs = Math.abs(value);
  if (abs >= 1000) return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (abs >= 1) return value.toFixed(decimals);
  return value.toFixed(Math.min(9, Math.max(decimals, 6)));
}

/** Compact program label — trims the noisy `Program…` suffix web3.js adds. */
function programLabel(ix: { program?: string; programId?: string }): string {
  if (ix.program) return ix.program.replace(/\s*Program$/, '');
  return ix.programId ? shortKey(ix.programId, 4, 4) : 'Unknown';
}

/**
 * The instruction list. Renders the parsed `Transfer`/`Mint`/`Create` shapes
 * that pump.fun, SPL token, and our pm-AMM program all produce.
 */
function InstructionRow({
  ix,
  index,
  cluster,
  depth = 0,
}: {
  ix: {
    program?: string;
    programId?: string;
    parsed?: { type?: string; info?: Record<string, unknown> };
    accounts?: string[];
    data?: string;
  };
  index: number;
  cluster: string;
  depth?: number;
}) {
  const info = ix.parsed?.info ?? {};
  const type = ix.parsed?.type;

  const str = (k: string): string | null => {
    const v = info[k];
    return typeof v === 'string' ? v : null;
  };

  const amountRaw = info.amount;
  const amount =
    typeof amountRaw === 'string' || typeof amountRaw === 'number'
      ? String(amountRaw)
      : null;

  const source = str('source');
  const destination = str('destination');
  const authority = str('authority') ?? str('multisigAuthority');
  const mint = str('mint');
  const lamports = info.lamports;

  return (
    <div
      className="border-b border-white/[0.05] py-2 last:border-0"
      style={{ paddingLeft: depth * 14 }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#00F0FF]/30 bg-[#00F0FF]/10 font-mono text-[9px] font-bold text-[#00F0FF]">
          {index}
        </span>
        <span className="font-mono text-[11px] font-bold text-white">
          {type ?? 'Raw instruction'}
        </span>
        <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-px font-mono text-[9px] text-slate-400">
          {programLabel(ix)}
        </span>
      </div>

      <div className="mt-1 space-y-0.5 pl-6.5 text-[11px] text-slate-400">
        {source && destination && (
          <p className="flex flex-wrap items-center gap-1">
            <span>From</span>
            <Link
              href={`/scanner/account/${source}?cluster=${cluster}`}
              className="font-mono text-[#00F0FF] hover:underline"
            >
              {shortKey(source)}
            </Link>
            <span>to</span>
            <Link
              href={`/scanner/account/${destination}?cluster=${cluster}`}
              className="font-mono text-[#00F0FF] hover:underline"
            >
              {shortKey(destination)}
            </Link>
            {amount && (
              <span className="font-mono text-white">
                for{' '}
                {Number(amount) / (mint ? 1e0 : 1)}
                <span className="text-slate-500">
                  {mint ? ' tokens' : ' lamports'}
                </span>
              </span>
            )}
          </p>
        )}
        {mint && (
          <p className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1">
              <Coins className="h-3 w-3 text-[#B829EA]" />
              Mint
            </span>
            <Link
              href={`/scanner/token/${mint}?cluster=${cluster}`}
              className="font-mono text-[#e5a8ff] hover:underline"
            >
              {shortKey(mint)}
            </Link>
          </p>
        )}
        {authority && (
          <p className="flex flex-wrap items-center gap-1">
            <span>Authority</span>
            <Link
              href={`/scanner/account/${authority}?cluster=${cluster}`}
              className="font-mono text-[#00F0FF] hover:underline"
            >
              {shortKey(authority)}
            </Link>
          </p>
        )}
        {!source && !mint && !authority && lamports !== undefined && (
          <p className="font-mono">
            {String(lamports)} lamports
          </p>
        )}
        {!ix.parsed && ix.data && (
          <p className="font-mono text-slate-500">
            data {ix.data.slice(0, 44)}
            {ix.data.length > 44 ? '…' : ''}
          </p>
        )}
      </div>
    </div>
  );
}

export function TxView({
  signature,
  tx,
  cluster,
  summary,
  marketContext,
}: {
  signature: string;
  tx: ScanTransaction | null;
  cluster: string;
  summary?: TransactionSummary | null;
  marketContext?: {
    name: string;
    publicKey: string;
    yesMint: string;
    noMint: string;
    yesPrice: number;
    noPrice: number;
    yesSupply: string;
    noSupply: string;
    unit: string;
  } | null;
}) {
  if (!tx) {
    return (
      <ScanCard title="Transaction" icon={<Activity className="h-3.5 w-3.5 text-[#00F0FF]" />}>
        <EmptyState message="Transaction not found on this cluster. Check the signature and the active network above." />
      </ScanCard>
    );
  }

  const success = !tx.meta?.err;
  const keys = tx.transaction.message.accountKeys;
  const signer = keys.find((k) => k.signer)?.pubkey ?? keys[0]?.pubkey ?? '';
  const sol = solDeltas(tx);
  const tokens = tokenDeltas(tx);
  const feeSol = (tx.meta?.fee ?? 0) / 1e9;
  const txSummary = summary ?? { title: 'Solana transaction', description: 'Transaction instructions and verified balance changes are shown below.', kind: 'Solana', marketPda: null, yesMint: null, noMint: null, marketName: null };
  const signerTokenDelta = (mint: string) => tokens.filter((row) => row.mint === mint && row.owner === signer).reduce((sum, row) => sum + row.delta, 0);

  return (
    <div className="space-y-3">
      {/* ---------- summary hero ---------- */}
      <ScanCard
        title={txSummary.title}
        icon={<Activity className="h-3.5 w-3.5 text-[#00F0FF]" />}
        right={
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
              success
                ? 'border-[#14F195]/45 bg-[#14F195]/12 text-[#14F195]'
                : 'border-[#ff4d6d]/45 bg-[#ff4d6d]/12 text-[#ff8fa3]'
            }`}
          >
            {success ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : (
              <XCircle className="h-3 w-3" />
            )}
            {success ? 'SUCCESS' : 'FAILED'}
          </span>
        }
      >
        <div className="mb-3 rounded-xl border border-[#00F0FF]/15 bg-[#00F0FF]/[.035] px-3 py-2.5">
          <div className="mb-1 flex items-center gap-2">
            <span className="rounded-full border border-[#00F0FF]/20 bg-[#00F0FF]/[.06] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#8ceaf4]">{txSummary.kind}</span>
            <span className="font-mono text-[10px] text-slate-500">What happened</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-200">{txSummary.description}</p>
        </div>
        <InfoRow label="Signature">
          <CopyValue value={signature} />
        </InfoRow>
        <InfoRow label="Block / Timestamp">
          <span className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-300">
            <Blocks className="h-3 w-3 text-slate-500" />
            {tx.slot.toLocaleString('en-US')}
            <span className="text-slate-500">·</span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Clock className="h-3 w-3" />
              {formatUtc(tx.blockTime)}
            </span>
            <span className="text-slate-500">({relativeTime(tx.blockTime)})</span>
          </span>
        </InfoRow>
        <InfoRow label="Result">
          <span
            className={`inline-flex items-center gap-1 font-mono text-xs font-semibold ${
              success ? 'text-[#14F195]' : 'text-[#ff8fa3]'
            }`}
          >
            {success ? 'Finalized (MAX Confirmations)' : 'Execution reverted'}
          </span>
        </InfoRow>
        <InfoRow label="Signer">
          <Link
            href={`/scanner/account/${signer}?cluster=${cluster}`}
            className="font-mono text-xs text-[#00F0FF] hover:underline"
          >
            {signer}
          </Link>
        </InfoRow>
        <InfoRow label="Fee">
          <span className="font-mono text-xs text-slate-300">
            {feeSol.toFixed(9)} SOL
          </span>
        </InfoRow>
        {typeof tx.meta?.computeUnitsConsumed === 'number' && (
          <InfoRow label="Compute Units">
            <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-300">
              <Cpu className="h-3 w-3 text-slate-500" />
              {tx.meta.computeUnitsConsumed.toLocaleString('en-US')}
            </span>
          </InfoRow>
        )}
      </ScanCard>

      {txSummary.kind === 'pm-AMM' && txSummary.marketPda && (
        <ScanCard title="Market context" icon={<Coins className="h-3.5 w-3.5 text-[#B829EA]" />}>
          <InfoRow label="Market question">
            <span className="break-words text-sm font-semibold leading-relaxed text-white">{marketContext?.name ?? txSummary.marketName ?? `Market ${shortKey(txSummary.marketPda)}`}</span>
          </InfoRow>
          <InfoRow label="Market PDA">
            <Link href={`/scanner/account/${txSummary.marketPda}?cluster=${cluster}`} className="break-all font-mono text-[11px] text-[#00F0FF] hover:underline">{txSummary.marketPda}</Link>
          </InfoRow>
          {marketContext ? <>
            <InfoRow label="Current odds"><span className="font-mono text-xs"><strong className="text-[#14F195]">YES {(marketContext.yesPrice * 100).toFixed(1)}¢</strong><span className="mx-2 text-slate-600">/</span><strong className="text-rose-300">NO {(marketContext.noPrice * 100).toFixed(1)}¢</strong></span></InfoRow>
            <InfoRow label="Current YES supply"><span className="font-mono text-xs text-[#14F195]">{Number(marketContext.yesSupply).toLocaleString('en-US', { maximumFractionDigits: 4 })} YES</span></InfoRow>
            <InfoRow label="Current NO supply"><span className="font-mono text-xs text-rose-300">{Number(marketContext.noSupply).toLocaleString('en-US', { maximumFractionDigits: 4 })} NO</span></InfoRow>
            <InfoRow label="Signer YES / NO change"><span className="font-mono text-xs"><strong className={signerTokenDelta(marketContext.yesMint) >= 0 ? 'text-[#14F195]' : 'text-rose-300'}>{signerTokenDelta(marketContext.yesMint) >= 0 ? '+' : ''}{fmtAmount(signerTokenDelta(marketContext.yesMint))} YES</strong><span className="mx-2 text-slate-600">/</span><strong className={signerTokenDelta(marketContext.noMint) >= 0 ? 'text-[#14F195]' : 'text-rose-300'}>{signerTokenDelta(marketContext.noMint) >= 0 ? '+' : ''}{fmtAmount(signerTokenDelta(marketContext.noMint))} NO</strong></span></InfoRow>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Current supply/odds are read live and may differ from values at the transaction slot. Signer changes are derived from this transaction&apos;s token balance records.</p>
          </> : <p className="text-xs text-slate-500">Market title and current YES/NO supply could not be loaded from this cluster. Transaction-level token changes remain available below where reported.</p>}
        </ScanCard>
      )}

      {/* ---------- balance changes ---------- */}
      {(sol.length > 0 || tokens.length > 0) && (
        <ScanCard title="Balance Changes" icon={<Coins className="h-3.5 w-3.5 text-[#14F195]" />}>
          <div className="space-y-1">
            {sol.map((row) => (
              <div
                key={`sol-${row.pubkey}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-1.5"
              >
                <Link
                  href={`/scanner/account/${row.pubkey}?cluster=${cluster}`}
                  className="font-mono text-[11px] text-[#00F0FF] hover:underline"
                >
                  {row.pubkey}
                </Link>
                <span
                  className={`font-mono text-[11px] font-bold ${
                    row.delta > 0 ? 'text-[#14F195]' : 'text-[#ff8fa3]'
                  }`}
                >
                  {row.delta > 0 ? '+' : ''}
                  {row.delta.toFixed(9)} SOL
                </span>
              </div>
            ))}
            {tokens.map((row, i) => (
              <div
                key={`tok-${row.mint}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-1.5"
              >
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {row.mint === marketContext?.yesMint || row.mint === marketContext?.noMint ? <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${row.mint === marketContext.yesMint ? 'bg-[#14F195]/10 text-[#14F195]' : 'bg-rose-400/10 text-rose-300'}`}>{row.mint === marketContext.yesMint ? 'YES' : 'NO'}</span> : null}
                  <Link
                    href={`/scanner/token/${row.mint}?cluster=${cluster}`}
                    className="font-mono text-[11px] text-[#e5a8ff] hover:underline"
                  >
                    {shortKey(row.mint, 8, 6)}
                  </Link>
                  {row.owner && (
                    <span className="font-mono text-[10px] text-slate-500">
                      → {shortKey(row.owner)}
                    </span>
                  )}
                </span>
                <span
                  className={`font-mono text-[11px] font-bold ${
                    row.delta > 0 ? 'text-[#14F195]' : 'text-[#ff8fa3]'
                  }`}
                >
                  {row.delta > 0 ? '+' : ''}
                  {fmtAmount(row.delta)}
                </span>
              </div>
            ))}
          </div>
        </ScanCard>
      )}

      {/* ---------- instruction stream ---------- */}
      <ScanCard title="Instruction Stream" icon={<ArrowUpRight className="h-3.5 w-3.5 text-[#00F0FF]" />}>
        <div className="rounded-xl border border-white/[0.07] bg-black/25 px-2.5">
          {tx.transaction.message.instructions.length === 0 && (
            <EmptyState message="No instructions in this transaction." />
          )}
          {tx.transaction.message.instructions.map((ix, i) => (
            <div key={i}>
              <InstructionRow ix={ix} index={i} cluster={cluster} />
              {tx.meta?.innerInstructions
                ?.filter((inner) => inner.index === i)
                .flatMap((inner) => inner.instructions)
                .map((child, j) => (
                  <InstructionRow
                    key={`${i}-${j}`}
                    ix={child}
                    index={j}
                    cluster={cluster}
                    depth={1}
                  />
                ))}
            </div>
          ))}
        </div>
      </ScanCard>

      {/* ---------- account list ---------- */}
      <ScanCard title="Accounts Involved" icon={<ArrowDownRight className="h-3.5 w-3.5 text-[#B829EA]" />}>
        <div className="space-y-1">
          {keys.map((key, i) => (
            <div
              key={`${key.pubkey}-${i}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/20 px-2.5 py-1 font-mono text-[10px]"
            >
              <Link
                href={`/scanner/account/${key.pubkey}?cluster=${cluster}`}
                className="text-[#00F0FF] hover:underline"
              >
                {key.pubkey}
              </Link>
              <span className="flex shrink-0 items-center gap-1">
                {key.signer && (
                  <span className="rounded border border-[#14F195]/35 bg-[#14F195]/10 px-1 py-px font-bold text-[#14F195]">
                    SIGNER
                  </span>
                )}
                {key.writable && (
                  <span className="rounded border border-[#00F0FF]/30 bg-[#00F0FF]/10 px-1 py-px font-bold text-[#00F0FF]">
                    WRITABLE
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      </ScanCard>
    </div>
  );
}
