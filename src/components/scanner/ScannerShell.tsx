import Link from 'next/link';
import { ArrowLeft, Radar, Search, ShieldCheck } from 'lucide-react';
import type { ScanCluster } from '@/lib/scanner/rpc';

/**
 * Shared dark chrome for every Sovereign Scanner page.
 *
 * Deliberately mimics the information density of a block explorer (full-width
 * rows, monospace values, a dense summary card) while staying inside the
 * Sovereign palette so recordings never cut to a third-party UI.
 */

export function ClusterBadge({ cluster }: { cluster: ScanCluster }) {
  const devnet = cluster === 'devnet';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${
        devnet
          ? 'border-[#B829EA]/45 bg-[#B829EA]/12 text-[#e5a8ff]'
          : 'border-[#14F195]/45 bg-[#14F195]/12 text-[#14F195]'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${devnet ? 'bg-[#B829EA]' : 'bg-[#14F195]'}`}
      />
      {devnet ? 'Devnet' : 'Mainnet'}
    </span>
  );
}

function ScannerSearchBox({ cluster }: { cluster: ScanCluster }) {
  return (
    <form action="/scanner" method="get" className="relative w-full sm:w-80">
      <input type="hidden" name="cluster" value={cluster} />
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
      <input
        type="text"
        name="q"
        placeholder="Search tx, account, or token…"
        autoComplete="off"
        spellCheck={false}
        className="w-full rounded-xl border border-white/10 bg-black/40 py-2 pl-9 pr-3 font-mono text-xs text-white outline-none transition placeholder:text-slate-500 focus:border-[#00F0FF]/55"
      />
    </form>
  );
}

export function ScannerShell({
  cluster,
  children,
}: {
  cluster: ScanCluster;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07070D]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-3 py-2.5 sm:px-6">
          <Link
            href="/"
            className="clay-pill inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono text-[11px] text-slate-300 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Terminal
          </Link>

          <span className="flex min-w-0 items-center gap-2">
            <span className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#00F0FF]/40 bg-[#00F0FF]/10">
              <Radar className="h-4 w-4 text-[#00F0FF]" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-mono text-xs font-bold uppercase tracking-[0.14em] text-white">
                Sovereign Scanner
              </span>
              <span className="hidden text-[10px] text-slate-400 sm:block">
                On-chain explorer · every transaction independently verifiable
              </span>
            </span>
          </span>

          <span className="ml-auto flex items-center gap-2">
            <ClusterBadge cluster={cluster} />
            <span className="hidden sm:block">
              <ScannerSearchBox cluster={cluster} />
            </span>
          </span>
        </div>

        <div className="mx-auto block max-w-[1440px] px-3 pb-2.5 sm:hidden">
          <ScannerSearchBox cluster={cluster} />
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-3 pb-16 pt-4 sm:px-6">{children}</main>

      <footer className="border-t border-white/[0.07] px-3 py-5 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 text-[10px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-[#14F195]" />
          <span className="font-mono">
            Sovereign Scanner · read-only view of Solana {cluster} · data served by our
            own RPC proxy
          </span>
        </div>
      </footer>
    </div>
  );
}

/** Section wrapper matching the terminal's glass cards. */
export function ScanCard({
  title,
  icon,
  right,
  children,
  className = '',
}: {
  title: string;
  icon?: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`glass-card rounded-2xl p-3.5 sm:p-4 ${className}`}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white">
          {icon}
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/12 bg-black/25 px-4 py-8 text-center">
      <p className="font-mono text-xs text-slate-400">{message}</p>
    </div>
  );
}

/** Two-column label/value row used across the summary panels. */
export function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-white/[0.06] py-1.5 last:border-0 sm:flex-row sm:items-center sm:gap-3">
      <span className="w-40 shrink-0 font-mono text-[10px] uppercase tracking-wider text-slate-500">
        {label}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  );
}
