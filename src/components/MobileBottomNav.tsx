'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Compass, Layers, LineChart, MoreHorizontal, Ticket, Wallet, X, BookOpen, Coffee, KeyRound, Shield, ScanSearch, Zap, Activity, RefreshCw, ShieldCheck } from 'lucide-react';
import { useExecutionMode } from '@/lib/executionMode';
import { ModeSwitcher } from './ModeSwitcher';

export type MobileNavKey = 'discover' | 'markets' | 'pmamm' | 'portfolio';

interface MobileBottomNavProps {
  active: MobileNavKey;
  onSelect: (key: MobileNavKey) => void;
  openPositions: number;
  unrealizedPnlUsd: number;
  onOpenTicket: () => void;
  ticketOpen: boolean;
  shieldedMode: boolean;
  onToggleShielded: () => void;
  ogUnlocked: boolean;
  onOpenTour: () => void;
  onOpenCoffee: () => void;
  onOpenOg: () => void;
  onOpenSovereignBlink: () => void;
}

const ITEMS: Array<{ id: MobileNavKey; label: string; Icon: typeof Compass }> = [
  { id: 'discover', label: 'Discover', Icon: Compass },
  { id: 'markets', label: 'Markets', Icon: LineChart },
  { id: 'pmamm', label: 'pm-AMM', Icon: Layers },
  { id: 'portfolio', label: 'Portfolio', Icon: Wallet },
];

export function MobileBottomNav({
  active, onSelect, openPositions, unrealizedPnlUsd, onOpenTicket, ticketOpen,
  shieldedMode, onToggleShielded, ogUnlocked, onOpenTour, onOpenCoffee, onOpenOg, onOpenSovereignBlink,
}: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [rpcCheck, setRpcCheck] = useState<{ state: 'idle' | 'checking' | 'online' | 'offline' | 'paper'; slot?: number; ms?: number; message?: string }>({ state: 'idle' });
  const { mode } = useExecutionMode();
  const pnlPositive = unrealizedPnlUsd >= 0;
  const closeAnd = (action: () => void) => () => { setMoreOpen(false); action(); };
  const checkNetwork = async () => {
    if (mode === 'paper') {
      setRpcCheck({ state: 'paper', message: 'Paper mode is simulated; no RPC is used.' });
      return;
    }
    setRpcCheck({ state: 'checking' });
    const started = performance.now();
    try {
      const response = await fetch('/api/rpc?cluster=devnet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(7000),
        body: JSON.stringify({ jsonrpc: '2.0', id: 'more-network-check', method: 'getSlot', params: [{ commitment: 'confirmed' }] }),
      });
      const result = await response.json();
      if (!response.ok || result?.error || !Number.isFinite(result?.result)) {
        throw new Error(result?.error?.message || `RPC check failed (HTTP ${response.status})`);
      }
      setRpcCheck({ state: 'online', slot: result.result, ms: Math.round(performance.now() - started) });
    } catch (error) {
      setRpcCheck({ state: 'offline', message: error instanceof Error ? error.message : 'Devnet RPC did not respond.' });
    }
  };

  return (
    <>
      {!ticketOpen && openPositions > 0 && (
        <button type="button" onClick={onOpenTicket} className="sp-safe-bottom-offset fixed left-1/2 z-40 inline-flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-full border border-[#00F0FF]/45 bg-[#0B1020]/95 px-3.5 py-2 font-mono text-[11px] font-bold text-white shadow-[0_8px_26px_rgba(0,240,255,0.25)] backdrop-blur lg:hidden" aria-label="Open trade ticket">
          <Ticket className="h-3.5 w-3.5 text-[#00F0FF]" />
          <span className={pnlPositive ? 'text-[#14F195]' : 'text-rose-300'}>{pnlPositive ? '+' : '−'}${Math.abs(unrealizedPnlUsd).toFixed(2)}</span>
          <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] text-slate-200">{openPositions} open</span>
        </button>
      )}

      {moreOpen && <button aria-label="Close More menu" onClick={() => setMoreOpen(false)} className="fixed inset-0 z-40 bg-black/30 lg:hidden" />}
      {moreOpen && (
        <section aria-label="More settings and tools" className="fixed inset-x-3 bottom-[calc(70px+env(safe-area-inset-bottom))] z-50 mx-auto max-h-[min(78dvh,620px)] max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0B0A16]/[.98] p-4 shadow-2xl backdrop-blur-xl lg:hidden">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-slate-200">More · settings &amp; tools</h2>
            <button onClick={() => setMoreOpen(false)} aria-label="Close More menu" className="rounded-lg p-1.5 text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
          </div>
          <div className="mb-3 rounded-xl border border-white/10 bg-black/30 p-2">
            <p className="mb-2 font-mono text-[10px] text-slate-400">Execution mode</p>
            <ModeSwitcher />
          </div>
          <button type="button" onClick={() => void checkNetwork()} disabled={rpcCheck.state === 'checking'} className="mb-3 flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-left disabled:opacity-70">
            <span className="flex min-w-0 items-center gap-2">
              <Activity className={`h-4 w-4 shrink-0 ${rpcCheck.state === 'online' ? 'text-[#14F195]' : rpcCheck.state === 'offline' ? 'text-rose-400' : 'text-cyan-300'}`} />
              <span className="min-w-0"><span className="block text-xs font-semibold text-slate-200">Network &amp; RPC status</span><span className="block truncate text-[10px] text-slate-500">{rpcCheck.state === 'online' ? `Devnet reachable · slot ${rpcCheck.slot} · ${rpcCheck.ms} ms` : rpcCheck.state === 'offline' ? `Devnet check failed · ${rpcCheck.message}` : rpcCheck.state === 'paper' ? rpcCheck.message : rpcCheck.state === 'checking' ? 'Checking Devnet via secure app RPC…' : `Active mode: ${mode.toUpperCase()} · tap to test Devnet`}</span></span>
            </span>
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 text-slate-400 ${rpcCheck.state === 'checking' ? 'animate-spin' : ''}`} />
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={closeAnd(onToggleShielded)} aria-label={`Sovereign Shield ${shieldedMode ? 'ON' : 'OFF'}`} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold ${shieldedMode ? 'border-[#14F195]/40 bg-[#14F195]/[.06] text-[#14F195]' : 'border-white/10 bg-white/[.04] text-slate-500'}`}><Shield className="h-4 w-4" />Shield {shieldedMode ? 'ON' : 'OFF'}</button>
            <button onClick={closeAnd(onOpenTour)} className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-left text-xs text-slate-200"><Compass className="h-4 w-4 text-[#00F0FF]" />Quick Tour</button>
            <button onClick={closeAnd(onOpenSovereignBlink)} className="flex min-h-11 items-center gap-2 rounded-xl border border-[#00F0FF]/25 bg-[#00F0FF]/[.05] px-3 text-left text-xs font-semibold text-[#8ceaf4]"><Zap className="h-4 w-4" />Sovereign Blink</button>
            <button onClick={closeAnd(onOpenOg)} aria-label={`OG Pass ${ogUnlocked ? 'active' : 'inactive'}`} title={`OG Pass ${ogUnlocked ? 'active' : 'inactive'}`} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold ${ogUnlocked ? 'border-[#B829EA]/50 bg-[#B829EA]/[.08] text-[#e5a8ff]' : 'border-white/10 bg-white/[.04] text-slate-500'}`}><KeyRound className="h-4 w-4" />OG</button>
            <button onClick={closeAnd(onOpenCoffee)} className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-left text-xs text-slate-200"><Coffee className="h-4 w-4 text-amber-300" />Coffee</button>
            <Link href="/scanner" onClick={() => setMoreOpen(false)} className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-xs text-slate-200"><ScanSearch className="h-4 w-4 text-cyan-300" />Scanner</Link>
            <Link href="/glossary" onClick={() => setMoreOpen(false)} aria-label="Glossary" title="Glossary" className="flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[.04] px-3 text-xs text-slate-200"><BookOpen className="h-4 w-4 text-fuchsia-300" /></Link>
            <button type="button" onClick={() => setSafetyOpen(true)} className="flex min-h-11 items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[.04] px-3 text-left text-xs font-semibold text-amber-100"><ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" />Safety &amp; Risk</button>
          </div>
          {safetyOpen && <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" role="presentation" onClick={() => setSafetyOpen(false)}>
            <section role="dialog" aria-modal="true" aria-labelledby="mobile-safety-title" className="w-full max-w-md rounded-2xl border border-amber-300/20 bg-[#0B0A16] p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
              <div className="mb-3 flex items-center justify-between gap-3"><h3 id="mobile-safety-title" className="flex items-center gap-2 font-mono text-sm font-bold text-amber-100"><ShieldCheck className="h-4 w-4 text-amber-300" />Safety &amp; Risk</h3><button type="button" onClick={() => setSafetyOpen(false)} aria-label="Close Safety and Risk" className="rounded-lg p-1.5 text-slate-400 hover:text-white"><X className="h-4 w-4" /></button></div>
              <ul className="space-y-2.5 text-xs leading-relaxed text-slate-300">
                <li><strong className="text-white">Paper</strong> is simulated. Paper balances and fills are not real funds or on-chain trades.</li>
                <li><strong className="text-white">Devnet / Burner</strong> use test-network assets. Check the active mode, market and amount before signing.</li>
                <li>A Blink builds a transaction; it is not sent until you approve it in your wallet. Never share a recovery phrase or private key.</li>
                <li>Scores and some market data can be estimated. They are not a safety guarantee; slippage, low liquidity and LP loss are possible.</li>
                <li>If a transaction times out, check its signature in <Link href="/scanner" onClick={() => { setSafetyOpen(false); setMoreOpen(false); }} className="font-semibold text-[#00F0FF] underline">Sovereign Scanner</Link> before retrying. A timeout does not prove it failed.</li>
              </ul>
            </section>
          </div>}
        </section>
      )}

      <nav aria-label="Primary" className="sp-safe-bottom fixed inset-x-0 bottom-0 z-[45] border-t border-white/10 bg-[#07070D]/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {ITEMS.map(({ id, label, Icon }) => {
            const isActive = active === id;
            return <button key={id} type="button" onClick={() => { setMoreOpen(false); onSelect(id); }} aria-current={isActive ? 'page' : undefined} className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold transition active:scale-95 ${isActive ? 'text-[#00F0FF]' : 'text-slate-400'}`}>
              {isActive && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-[#00F0FF]" />}
              <Icon className="h-[18px] w-[18px]" /><span>{label}</span>
              {id === 'portfolio' && openPositions > 0 && <span className="absolute right-[24%] top-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#14F195] px-1 font-mono text-[8px] font-bold text-[#07070D]">{openPositions}</span>}
            </button>;
          })}
          <button type="button" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} aria-label="More settings and tools" className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold ${moreOpen ? 'text-[#00F0FF]' : 'text-slate-400'}`}>
            {moreOpen && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-[#00F0FF]" />}<MoreHorizontal className="h-[18px] w-[18px]" /><span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
