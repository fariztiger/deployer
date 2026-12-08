'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, RefreshCw, Search, Zap } from 'lucide-react';
import { BlinkPreview } from './BlinkPreview';
import { fetchPmAmmPools } from '@/lib/pmAmmStore';
import type { DecodedMarketState } from '@/lib/pmAmmHelpers';

const shortPda = (value: string) => `${value.slice(0, 6)}…${value.slice(-5)}`;

export function SovereignBlinkHub({ initialMarket }: { initialMarket?: string | null }) {
  const [markets, setMarkets] = useState<DecodedMarketState[]>([]);
  const [selectedPda, setSelectedPda] = useState(initialMarket ?? '');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPmAmmPools(true);
      setMarkets(result);
      if (!result.length) setError('No pm-AMM markets returned from the Devnet scan. You can still open a Blink directly by pasting a market PDA below.');
      else setSelectedPda((current) => current || result.find((m) => !m.resolved && !m.isExpired)?.publicKey || result[0].publicKey);
    } catch {
      setError('Could not load available markets. Check the Devnet RPC and try again, or paste a market PDA.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { if (initialMarket) setSelectedPda(initialMarket); }, [initialMarket]);

  const filteredMarkets = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return markets;
    return markets.filter((market) => market.name.toLowerCase().includes(term) || market.publicKey.toLowerCase().includes(term) || market.marketId.toLowerCase().includes(term));
  }, [markets, query]);

  const selected = markets.find((market) => market.publicKey === selectedPda);
  const openTypedPda = () => {
    const value = query.trim();
    if (value.length < 32 || value.length > 44 || !/^[1-9A-HJ-NP-Za-km-z]+$/.test(value)) return;
    setSelectedPda(value);
  };

  const copyLink = async (pda = selectedPda) => {
    if (!pda) return;
    const url = `${window.location.origin}/blink?cluster=devnet&market=${encodeURIComponent(pda)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { setCopied(false); }
  };

  return (
    <main className="mx-auto max-w-[1680px] px-3 pb-28 pt-4 sm:px-6 sm:pt-6 lg:pb-8">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#00F0FF]"><Zap className="h-3.5 w-3.5" />Sovereign Blink</div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">Open a market Blink</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">Choose a Devnet pm-AMM market to inspect its action and trade flow. Opening the Blink never signs or sends until you choose an action and approve it in your wallet.</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-xs font-semibold text-slate-200 hover:border-[#00F0FF]/40 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh markets</button>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-12 lg:items-start">
        <section className="min-w-0 space-y-3 lg:col-span-4">
          <div className="glass-card space-y-3 rounded-2xl p-3 sm:p-4">
            <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400" htmlFor="blink-market-select">Available Blinks · Devnet</label>
            <select id="blink-market-select" value={selectedPda} onChange={(event) => setSelectedPda(event.target.value)} className="h-11 w-full min-w-0 rounded-xl border border-white/10 bg-[#0B0A16] px-3 text-sm text-white focus:border-[#00F0FF]/50 focus:outline-none">
              {!selectedPda && <option value="">Choose a market…</option>}
              {markets.map((market) => <option key={market.publicKey} value={market.publicKey}>{market.name} · {shortPda(market.publicKey)}</option>)}
              {selectedPda && !markets.some((market) => market.publicKey === selectedPda) && <option value={selectedPda}>Custom PDA · {shortPda(selectedPda)}</option>}
            </select>
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') openTypedPda(); }} placeholder="Search question or paste market PDA…" aria-label="Search by market question or paste market PDA" className="h-11 w-full min-w-0 rounded-xl border border-white/10 bg-black/30 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-[#00F0FF]/50 focus:outline-none" />
            </label>
            {query.trim().length >= 32 && !filteredMarkets.length && <button type="button" onClick={openTypedPda} className="w-full rounded-lg border border-[#00F0FF]/20 bg-[#00F0FF]/[.05] px-3 py-2 text-left text-xs text-[#8ceaf4]">Open this PDA in Blink →</button>}
            {error && <p className="rounded-lg border border-amber-400/20 bg-amber-400/[.05] p-2.5 text-xs leading-relaxed text-amber-200">{error}</p>}
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-slate-500"><span>{loading ? 'Scanning Devnet…' : `${filteredMarkets.length} market${filteredMarkets.length === 1 ? '' : 's'} found`}</span><span>Search by question or PDA</span></div>
          </div>

          <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-1 lg:max-h-[calc(100vh-310px)]">
            {filteredMarkets.map((market) => {
              const active = market.publicKey === selectedPda;
              return <div key={market.publicKey} className={`rounded-xl border p-3 transition ${active ? 'border-[#00F0FF]/45 bg-[#00F0FF]/[.06]' : 'border-white/10 bg-black/20 hover:border-white/20'}`}>
                <button type="button" onClick={() => setSelectedPda(market.publicKey)} className="block w-full min-w-0 text-left">
                  <span className="block break-words text-sm font-semibold leading-snug text-white">{market.name || 'Untitled market'}</span>
                  <span className="mt-1 block break-all font-mono text-[10px] text-slate-500">{shortPda(market.publicKey)} · #{market.marketId}</span>
                  <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 font-mono text-[9px] font-bold ${market.resolved ? 'bg-slate-500/15 text-slate-400' : market.isExpired ? 'bg-amber-400/10 text-amber-200' : 'bg-[#14F195]/10 text-[#14F195]'}`}>{market.resolved ? 'RESOLVED' : market.isExpired ? 'EXPIRED' : 'OPEN'} · YES {(market.yesPrice * 100).toFixed(1)}¢</span>
                </button>
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => void copyLink(market.publicKey)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-[10px] font-semibold text-slate-300 hover:border-white/25"><Copy className="h-3 w-3" />Copy link</button>
                  <button type="button" onClick={() => setSelectedPda(market.publicKey)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#00F0FF]/25 bg-[#00F0FF]/[.06] px-2.5 text-[10px] font-semibold text-[#8ceaf4] hover:border-[#00F0FF]/50"><ExternalLink className="h-3 w-3" />Launch here</button>
                </div>
              </div>;
            })}
            {!loading && !error && filteredMarkets.length === 0 && <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">No markets match that search. Paste a full PDA to open it directly.</div>}
          </div>
        </section>

        <section className="min-w-0 lg:col-span-8">
          {selectedPda ? <BlinkPreview key={selectedPda} market={selectedPda} cluster="devnet" embedded /> : <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">Select a market to load its Blink preview.</div>}
          {copied && <p role="status" className="mt-2 flex items-center gap-1.5 text-xs text-[#14F195]"><Check className="h-3.5 w-3.5" />Blink link copied to clipboard.</p>}
          {selected && <p className="mt-3 break-all font-mono text-[10px] text-slate-600">Market PDA: {selected.publicKey}</p>}
        </section>
      </div>
    </main>
  );
}
