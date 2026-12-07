'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';

interface PresetScript {
  id: string;
  label: string;
  duration: string;
  content: string;
}

const DEFAULT_SCRIPTS: PresetScript[] = [
  {
    id: 'elevator-60s',
    label: '60s Pitch',
    duration: '~1 min',
    content: `[OPENING — 0:00]
Hi judges — I'm presenting Sovereign Predict, an institutional-grade prediction & signal terminal built natively on Solana.

[THE PROBLEM — 0:10]
Most prediction markets break down in two places: traders jump into blind pools without on-chain risk context, and constant-product AMMs bleed LPs dry through Loss-Versus-Rebalancing right before expiry.

[THE SOLUTION — 0:22]
Sovereign Predict combines a live Solana Devnet pm-AMM engine powered by Paradigm's Gaussian invariant with a real-time signal radar, self-hosted Solana Actions v2.2.1 Blinks, and our own zero-dependency Sovereign Scanner.

[LIVE PROOF — 0:38]
Switch to Burner mode — one click gives you an ephemeral Devnet wallet and 1,000 mUSDC from the faucet. Simulate a swap to inspect exact Compute Units, execute on-chain, redeem complete YES+NO pairs even after market expiry, and verify the transaction right inside /scanner.

[CLOSING — 0:52]
Zero external redirects. Full separation of real on-chain execution versus clearly labelled simulated analytics. Ready for your questions!`,
  },
  {
    id: 'demo-3min',
    label: '3-Min Demo',
    duration: '~3 min',
    content: `[0:00 — INTRO & ARCHITECTURE]
Welcome to Sovereign Predict (tspsp.vercel.app).
Notice the single mode switcher in the top right: Paper, Burner, and Devnet Wallet. Every balance badge strictly isolates the active mode so you never confuse simulated funds with real on-chain mUSDC.

[0:30 — ACT 1: DISCOVER RADAR]
[ACTION: Click Discover tab]
Before trading, traders see Pump.fun launches filtered through 5 Hard Gates, Cross-Venue Polymarket Arbitrage spreads, and Smart Money flows. Measured on-chain data is labelled separately from modelled estimates — no fake numbers.

[1:00 — ACT 2: REAL ON-CHAIN pm-AMM ARENA]
[ACTION: Switch to Burner -> Click pm-AMM tab -> Click Claim 1,000 mUSDC]
This is live on Solana Devnet (program GV1FMG...wN16y) via @pm-amm/sdk.
Unlike static LMSR or CPMM pools, our pm-AMM enforces Paradigm's Gaussian invariant with dynamic variance scaling, reducing LP Loss-Versus-Rebalancing (LVR) as expiry approaches.

[1:35 — LIVE SWAP, CU TELEMETRY & REDEEM PAIR]
[ACTION: Click Simulate Swap -> Point at exact Compute Units -> Execute 10 mUSDC -> YES]
Look at the simulation receipt: exact Compute Units reported before signing.
Now notice our Redeem Pair button (1 YES + 1 NO -> 1 mUSDC). Even if a market is expired and unresolved — where normal swaps revert with MarketExpired — users can burn complete sets directly at 1:1 with zero stuck collateral.

[2:10 — ACT 3: SOVEREIGN SCAN + SELF-HOSTED /BLINK]
[ACTION: Click Proof ↗ -> Show /scanner/tx/... -> Open /blink]
Every proof link opens our own Sovereign Scanner backed by our RPC proxy — never breaks if a third-party explorer lags.
And because dial.to can be paused, /blink is self-hosted with dynamic satori+sharp OG cards and a 4-second timeout guard for X unfurls.

[2:40 — FUTURE VISION: BLINK VS WINK 😉👁️]
Finally, our post-hackathon roadmap introduces Wink: an upgraded Solana Actions v2 runner, Chrome extension, and community-guarded Blink Jail registry with L2 optimistic batching. Thank you!`,
  },
  {
    id: 'blink-wink',
    label: 'Blink vs Wink',
    duration: '~30s',
    content: `[FOUNDER QUOTE — BLINK VS WINK 😉👁️]
"A blink is closing and opening both eyes (usually an automatic reflex), while a wink is closing and opening just one eye (usually on purpose to send a signal)."

Key Differences:
• Eyes used: Blinking uses both eyes. Winking uses one eye.
• Intent: A Blink executes automatically; a Wink is an intentional, security-verified signal.

[WINK ROADMAP SECURITY FLOW]
14-Point Action Inspector -> Wink Guard + Wink Escrow PDA -> Community Blink Jail SOL bond:
• Confirmed malicious report: 75%–90% refund (10%–25% inspection fee scaled by Soulbound Badge tier)
• False report: 25% refund (75% slashed)
• Optimistic Rollup window (24–72h) + L2 batched Merkle root submission to Solana L1
• 1 Epoch = 1 Month $WINK claim cycle.`,
  },
  {
    id: 'judge-qa',
    label: 'Judge Q&A',
    duration: 'Reference',
    content: `[Q1: WHAT IS REAL ON-CHAIN VS SIMULATED?]
A: 100% transparent split:
• REAL (Solana Devnet): pm-AMM Arena (swap, dynamic LP, create market, claim winnings, redeemPair), mUSDC faucet, /api/actions/pm-amm (Actions v2.2.1), /blink interactive runner, /scanner RPC inspector, constant-time verified webhooks.
• SIMULATED (Paper Mode): Discover paper simulator, Binary LMSR desk, and 0–100 Mindshare Attention Perps — clearly tagged "Paper execution".

[Q2: HOW DO YOU COMPARE TO PAIREXIT?]
A: PairExit targets the same pm-AMM program (GV1FMG...wN16y) for expired/unresolved markets using an Offer PDA escrow in local LiteSVM tests (~23,862 CU for FillOffer CPI).
Sovereign Predict ships live on Solana Devnet today AND exposes native redeemPair(1 YES + 1 NO -> 1 mUSDC) directly in the UI with live simulateTransaction Compute Unit telemetry.

[Q3: WHY SELF-HOST /BLINK AND /SCANNER?]
A: During live demos, third-party dependencies fail (dial.to recently returned 503 DEPLOYMENT_PAUSED). Self-hosting both /blink and /scanner guarantees judges always get a working, on-brand end-to-end transaction flow.

[Q4: WHY SATORI+SHARP FOR /API/OG?]
A: Next.js ImageResponse threw 500s on Vercel runtimes. Satori + Sharp with local Space Grotesk fonts, crisp 800x800 PNG icons, and a 4s RPC AbortController ensures X/Twitter cards unfurl reliably every time.`,
  },
  {
    id: 'custom',
    label: 'My Script',
    duration: 'Upload / Edit',
    content: `Paste your own presentation notes here — OR click "Upload .txt/.md" above to load a script file from your computer.

Your custom script is saved automatically in localStorage so it stays ready during your live demo!`,
  },
];

const STORAGE_KEY = 'sp_custom_teleprompter_v1';

interface PitchTeleprompterProps {
  open: boolean;
  onClose: () => void;
}

export function PitchTeleprompter({ open, onClose }: PitchTeleprompterProps) {
  const [activeId, setActiveId] = useState<string>('demo-3min');
  const [customText, setCustomText] = useState<string>(DEFAULT_SCRIPTS[4].content);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1.0); // px per tick factor
  const [fontSize, setFontSize] = useState<number>(15);
  const [opacity, setOpacity] = useState<number>(92);
  const [compact, setCompact] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setCustomText(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!playing || !open || editing) return;
    let rafId = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      const el = scrollRef.current;
      if (el) {
        // ~28 px/sec at 1.0x speed
        carry += (dt / 1000) * 28 * speed;
        if (carry >= 1) {
          const step = Math.floor(carry);
          el.scrollTop += step;
          carry -= step;
        }
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setPlaying(false);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, open, editing, speed]);

  const currentScript =
    activeId === 'custom'
      ? customText
      : (DEFAULT_SCRIPTS.find((s) => s.id === activeId)?.content ?? '');

  const saveCustom = (txt: string, name?: string) => {
    setCustomText(txt);
    setActiveId('custom');
    if (name) setCustomFileName(name);
    try {
      window.localStorage.setItem(STORAGE_KEY, txt);
    } catch {
      // ignore
    }
  };

  const handleFile = async (file: File) => {
    if (file.size > 1_000_000) return;
    const text = await file.text();
    saveCustom(text, file.name);
    setEditing(false);
    setPlaying(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentScript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  if (!open) return null;

  return (
    <aside
      aria-label="Pitch Teleprompter & Snippet Dashboard"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void handleFile(file);
      }}
      style={{ backgroundColor: `rgba(8, 11, 22, ${opacity / 100})` }}
      className={`fixed bottom-4 right-4 z-[95] flex flex-col overflow-hidden rounded-2xl border backdrop-blur-xl shadow-[0_24px_70px_rgba(0,0,0,0.7)] transition-all ${
        dragOver ? 'border-[#14F195] ring-2 ring-[#14F195]/40' : 'border-[#00F0FF]/40'
      } ${
        compact
          ? 'h-[230px] w-[min(420px,calc(100vw-24px))]'
          : 'h-[min(520px,calc(100vh-96px))] w-[min(520px,calc(100vw-24px))]'
      }`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#00F0FF]" />
          <span className="font-mono text-xs font-bold tracking-wide text-white">
            TELEPROMPTER
          </span>
          <span className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-slate-300 sm:inline">
            Ctrl+Shift+P
          </span>
        </div>
        <div className="flex items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.markdown,text/plain,text/markdown"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload .txt or .md script"
            className="inline-flex items-center gap-1 rounded-lg border border-[#14F195]/35 bg-[#14F195]/10 px-2 py-1 font-mono text-[10px] font-semibold text-[#14F195] hover:bg-[#14F195]/20"
          >
            <Upload className="h-3 w-3" /> Upload
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Copy active script"
            className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-300 hover:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#14F195]" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            title={compact ? 'Expand panel' : 'Compact overlay'}
            className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-300 hover:text-white"
          >
            {compact ? <Maximize2 className="h-3.5 w-3.5" /> : <Minimize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              onClose();
            }}
            aria-label="Close teleprompter"
            className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Script Tabs */}
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-white/10 px-3 py-1.5">
        {DEFAULT_SCRIPTS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setActiveId(s.id);
              setEditing(false);
              setPlaying(false);
              if (scrollRef.current) scrollRef.current.scrollTop = 0;
            }}
            className={`whitespace-nowrap rounded-lg px-2 py-1 font-mono text-[10px] font-semibold transition ${
              activeId === s.id
                ? 'border border-[#00F0FF]/50 bg-[#00F0FF]/15 text-[#00F0FF]'
                : 'border border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            {s.id === 'custom' && customFileName ? customFileName : s.label}
          </button>
        ))}
        {activeId === 'custom' && (
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setPlaying(false);
            }}
            className="ml-auto whitespace-nowrap rounded-md border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200"
          >
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </div>

      {/* Script Viewport with Subtle Reading Guide Bar */}
      <div className="relative min-h-0 flex-1">
        {!editing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[26%] h-9 border-y border-[#00F0FF]/20 bg-[#00F0FF]/[0.04]"
          />
        )}
        {editing && activeId === 'custom' ? (
          <textarea
            value={customText}
            onChange={(e) => saveCustom(e.target.value)}
            className="h-full w-full resize-none bg-transparent p-4 font-sans text-xs leading-relaxed text-slate-100 outline-none"
            placeholder="Paste or type your presentation script..."
          />
        ) : (
          <div
            ref={scrollRef}
            style={{ fontSize: `${fontSize}px` }}
            className="h-full overflow-y-auto px-4 py-4 font-sans leading-[1.7] text-slate-100"
          >
            {currentScript.split('\n').map((line, idx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={idx} className="h-3" />;
              if (trimmed.startsWith('[ACTION:')) {
                return (
                  <div
                    key={idx}
                    className="my-1.5 rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 font-mono text-[0.78em] font-bold text-amber-300"
                  >
                    {trimmed}
                  </div>
                );
              }
              if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
                return (
                  <div
                    key={idx}
                    className="mt-3 font-mono text-[0.75em] font-bold uppercase tracking-wider text-[#00F0FF]"
                  >
                    {trimmed}
                  </div>
                );
              }
              return (
                <p key={idx} className="text-slate-100/95">
                  {line}
                </p>
              );
            })}
            <div className="h-24" />
          </div>
        )}
        {dragOver && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#060913]/85 font-mono text-xs font-bold text-[#14F195]">
            Drop .txt / .md script file here
          </div>
        )}
      </div>

      {/* Controls Footer */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-white/10 bg-black/30 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setPlaying((p) => !p);
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold transition ${
              playing
                ? 'bg-amber-400 text-black'
                : 'bg-gradient-to-r from-[#00F0FF] to-[#14F195] text-black'
            }`}
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing ? 'Pause' : 'Auto-Scroll'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              if (scrollRef.current) scrollRef.current.scrollTop = 0;
            }}
            title="Scroll back to top"
            className="rounded-lg border border-white/10 bg-white/[0.05] p-1.5 text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[10px] text-slate-300">
          <label className="flex items-center gap-1">
            <span>{speed.toFixed(1)}x</span>
            <input
              type="range"
              min="0.4"
              max="3"
              step="0.2"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-12 accent-[#00F0FF]"
            />
          </label>
          <label className="flex items-center gap-1">
            <span>{fontSize}px</span>
            <input
              type="range"
              min="12"
              max="24"
              step="1"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-12 accent-[#14F195]"
            />
          </label>
          {!compact && (
            <label className="hidden items-center gap-1 sm:flex">
              <span>{opacity}%</span>
              <input
                type="range"
                min="40"
                max="98"
                step="2"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-12 accent-[#B829EA]"
              />
            </label>
          )}
        </div>
      </div>
    </aside>
  );
}
