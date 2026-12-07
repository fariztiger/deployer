import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Compass, Radar, ScanLine, ShieldCheck } from 'lucide-react';
import { ScannerShell, ScanCard } from '@/components/scanner/ScannerShell';
import { isValidAddress, isValidSignature, type ScanCluster } from '@/lib/scanner/rpc';

export const metadata: Metadata = {
  title: 'Sovereign Scanner — On-chain Explorer',
  description:
    'Read-only Solana explorer: inspect transactions, accounts, and tokens inside the Sovereign Protocol terminal.',
};

export const dynamic = 'force-dynamic';

function resolveCluster(value?: string | string[]): ScanCluster {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'mainnet-beta' || raw === 'mainnet' ? 'mainnet-beta' : 'devnet';
}

export default async function ScannerPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cluster?: string }>;
}) {
  const params = await searchParams;
  const cluster = resolveCluster(params.cluster);
  const query = (params.q ?? '').trim();

  // A pasted value goes straight to the right resolver — signatures are long,
  // base58 addresses are 32–44 chars.
  if (query) {
    if (isValidSignature(query)) {
      redirect(`/scanner/tx/${query}?cluster=${cluster}`);
    }
    if (isValidAddress(query)) {
      redirect(`/scanner/account/${query}?cluster=${cluster}`);
    }
  }

  return (
    <ScannerShell cluster={cluster}>
      <div className="mx-auto max-w-3xl space-y-3">
        <ScanCard
          title="Search the chain"
          icon={<Radar className="h-3.5 w-3.5 text-[#00F0FF]" />}
        >
          <form action="/scanner" method="get" className="space-y-3">
            <input type="hidden" name="cluster" value={cluster} />
            <div className="relative">
              <ScanLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                name="q"
                autoFocus
                placeholder="Transaction signature, wallet address, or token mint…"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-xl border border-white/10 bg-black/45 py-3 pl-10 pr-3 font-mono text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-[#00F0FF]/55"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] text-slate-500">
                Paste a signature to see its full instruction stream.
              </p>
              <button
                type="submit"
                className="clay-pill rounded-xl px-4 py-1.5 font-mono text-[11px] font-bold text-[#00F0FF]"
              >
                Inspect
              </button>
            </div>
          </form>

          {query && (
            <p className="mt-2 rounded-lg border border-[#ff4d6d]/35 bg-[#ff4d6d]/10 px-2.5 py-1.5 font-mono text-[10px] text-[#ff8fa3]">
              That does not look like a valid signature or address.
            </p>
          )}
        </ScanCard>

        <ScanCard
          title="What this covers"
          icon={<Compass className="h-3.5 w-3.5 text-[#14F195]" />}
        >
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              {
                title: 'Transactions',
                body: 'Result, fee, compute units, balance deltas, parsed instructions and inner CPI calls.',
              },
              {
                title: 'Accounts',
                body: 'SOL balance, owner program, recent signature history, and SPL token holdings.',
              },
              {
                title: 'Tokens',
                body: 'Mint authority, supply, decimals, and the largest holders of the mint.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-white/[0.07] bg-black/25 p-2.5"
              >
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                  {item.title}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </ScanCard>

        <div className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-black/20 px-3 py-2">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14F195]" />
          <p className="text-[10px] leading-relaxed text-slate-400">
            The scanner is read-only and never asks for a signature. Data is fetched
            through our own RPC proxy, so no third-party explorer is loaded during a
            demo. Prefer a full-precision explorer for production auditing.{' '}
            <Link href="/" className="text-[#00F0FF] hover:underline">
              Back to the terminal
            </Link>
            .
          </p>
        </div>
      </div>
    </ScannerShell>
  );
}
