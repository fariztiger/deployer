'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  GraduationCap,
  Rocket,
  Sparkles,
  X,
} from 'lucide-react';
import type { HeaderTab } from './HeaderBar';

export type TourTrack = 'simple' | 'advanced';

interface TourStep {
  id: string;
  title: string;
  badge: string;
  body: string;
  tip?: string;
  selector?: string;
  tab?: HeaderTab;
  linkHref?: string;
  linkLabel?: string;
}

const SIMPLE_STEPS: TourStep[] = [
  {
    id: 'welcome',
    badge: 'Step 1 · Overview',
    title: 'Welcome to Sovereign Predict',
    body: 'A Solana-native dual-engine prediction terminal. Switch between zero-risk Paper trading, a 1-click Devnet Burner wallet, or your own Phantom/Solflare wallet in the top bar.',
    tip: 'Use ← / → arrow keys or Esc anytime to navigate this tour.',
    selector: '[data-tour="mode-switcher"]',
    tab: 'screener',
  },
  {
    id: 'discover',
    badge: 'Step 2 · Signal Radar',
    title: 'Discover High-Conviction Setups',
    body: 'Start here to inspect live Pump.fun graduations, Cross-Venue Polymarket Arbitrage spreads, and Smart Money flows. Measured on-chain facts are tagged separately from modelled estimates.',
    selector: '[data-tour="nav-screener"]',
    tab: 'screener',
  },
  {
    id: 'markets',
    badge: 'Step 3 · Binary & Perps',
    title: 'Trade Binary Markets & Attention Perps',
    body: 'Place instant YES/NO trades in Markets or speculate on 0–100 Mindshare Velocity in Perps with Safe Size hints and live Shock-Test payoff previews.',
    selector: '[data-tour="nav-binary"]',
    tab: 'binary',
  },
  {
    id: 'pmamm',
    badge: 'Step 4 · Real Devnet Engine',
    title: 'Live $PREDICT pm-AMM Arena',
    body: 'The heart of our hackathon build: real Solana Devnet Gaussian LVR prediction pools (@pm-amm/sdk). Claim free 1,000 mUSDC faucet tokens, run 1-click swaps, or provide dynamic LP.',
    selector: '[data-tour="nav-pmamm"]',
    tab: 'pmamm',
  },
  {
    id: 'scanner-support',
    badge: 'Step 5 · Proof & Support',
    title: 'Verify On-Chain via Sovereign Scan',
    body: 'Every real Devnet signature opens in our built-in Sovereign Scanner (/scanner) — zero external explorer redirects. You can also test our self-hosted Blink page at /blink or fuel development via the Coffee button.',
    selector: '[data-tour="coffee-btn"]',
    tab: 'portfolio',
    linkHref: '/scanner?cluster=devnet',
    linkLabel: 'Open Sovereign Scan ↗',
  },
];

const ADVANCED_STEPS: TourStep[] = [
  {
    id: 'adv-modes',
    badge: '1/8 · Execution Isolation',
    title: 'Strict Paper vs Burner vs Devnet Separation',
    body: 'Paper mode runs off-chain simulated margin ($10k virtual). Burner generates an ephemeral Devnet keypair in-browser for zero-extension signing. Devnet connects Phantom/Solflare via Wallet Adapter.',
    tip: 'Balances in the navbar chip strictly reflect the active mode — never mixed.',
    selector: '[data-tour="mode-switcher"]',
    tab: 'screener',
  },
  {
    id: 'adv-gates',
    badge: '2/8 · Pump.fun 5 Hard Gates',
    title: 'Measured vs Modelled Token Screening',
    body: 'Discover enforces safety gates (mint/freeze authority, liquidity velocity, holder concentration). When Top-10 concentration comes from live upstream telemetry it displays a Measured badge instead of a synthetic guess.',
    selector: '[data-tour="nav-screener"]',
    tab: 'screener',
  },
  {
    id: 'adv-binary',
    badge: '3/8 · Binary Odds & Cross-Venue Arb',
    title: 'LMSR Pricing & Arbitrage Scanner',
    body: 'Compare implied probability curves against Polymarket spreads. Use the Order Ticket Exit Plan to stress-test partial fills, take-profit levels, and adverse slippage before committing capital.',
    selector: '[data-tour="nav-binary"]',
    tab: 'binary',
  },
  {
    id: 'adv-perps',
    badge: '4/8 · Attention Velocity Perps',
    title: '0–100 Mindshare Index (Simulated)',
    body: 'Trade narrative momentum directly on an index scaled 0 to 100. All simulated engines carry transparent labels so judges always know what settles on-chain vs in-browser.',
    selector: '[data-tour="nav-perps"]',
    tab: 'perps',
  },
  {
    id: 'adv-pmamm-lvr',
    badge: '5/8 · @pm-amm/sdk On-Chain Core',
    title: 'Gaussian LVR, CU Telemetry & Redeem Pair',
    body: 'Live Devnet program GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y. Simulate swaps for exact Compute Units (CU), provide dynamic liquidity, or call Redeem Pair (1 YES + 1 NO → 1 mUSDC) — valid even when a market is expired & unresolved!',
    tip: 'Redeem Pair natively unlocks complete-set capital even after swap closes at expiry.',
    selector: '[data-tour="nav-pmamm"]',
    tab: 'pmamm',
  },
  {
    id: 'adv-blink',
    badge: '6/8 · Solana Actions v2.2.1',
    title: 'Self-Hosted Interactive /blink & HD OG Cards',
    body: 'Because dial.to can be paused, /blink reads our own /api/actions/pm-amm endpoint, renders live probabilities via satori+sharp (with 4s X-card timeout guard), and signs real Devnet swaps inline.',
    selector: '[data-tour="balance-chip"]',
    tab: 'pmamm',
    linkHref: '/blink?cluster=devnet',
    linkLabel: 'Try /blink Page ↗',
  },
  {
    id: 'adv-scanner',
    badge: '7/8 · Zero-Dependency Explorer',
    title: 'In-App Sovereign Scanner (/scanner)',
    body: 'Inspect any TX signature, wallet account, or SPL mint through our own RPC proxy (/scanner/tx/[sig], /scanner/account/[addr], /scanner/token/[mint]). Supports both Devnet & Mainnet-Beta.',
    selector: '[data-tour="nav-portfolio"]',
    tab: 'portfolio',
    linkHref: '/scanner?cluster=devnet',
    linkLabel: 'Launch Scanner ↗',
  },
  {
    id: 'adv-teleprompter',
    badge: '8/8 · Judge & Demo Tools',
    title: 'Pitch Teleprompter Mode (Ctrl+Shift+P)',
    body: 'Click the Script icon in the header (or press Ctrl+Shift+P) to float an auto-scrolling teleprompter loaded with our 60s pitch, 3-min demo script, Blink-vs-Wink quote, and Q&A snippets — or upload your own .md/.txt file!',
    selector: '[data-tour="script-btn"]',
    tab: 'pmamm',
  },
];

interface FirstStepTourProps {
  open: boolean;
  onClose: () => void;
  onSelectTab: (tab: HeaderTab) => void;
}

interface SpotRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * FirstStep.js — Lightweight zero-dependency interactive spotlight tour
 * supporting dual Simple & Advanced tracks with live tab orchestration.
 */
export function FirstStepTour({ open, onClose, onSelectTab }: FirstStepTourProps) {
  const [track, setTrack] = useState<TourTrack | null>(null);
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState<SpotRect | null>(null);

  const steps = useMemo(
    () => (track === 'advanced' ? ADVANCED_STEPS : SIMPLE_STEPS),
    [track]
  );
  const current = track ? steps[index] : null;

  const measureTarget = useCallback((selector?: string) => {
    if (!selector || typeof window === 'undefined') {
      setSpot(null);
      return;
    }
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) {
      setSpot(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setSpot(null);
      return;
    }
    setSpot({
      top: Math.max(4, rect.top - 6),
      left: Math.max(4, rect.left - 6),
      width: rect.width + 12,
      height: rect.height + 12,
    });
  }, []);

  useEffect(() => {
    if (!open) {
      setTrack(null);
      setIndex(0);
      setSpot(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !current) return;
    if (current.tab) {
      onSelectTab(current.tab);
    }
    const raf = window.setTimeout(() => {
      measureTarget(current.selector);
    }, 120);
    const onResize = () => measureTarget(current.selector);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.clearTimeout(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, current, onSelectTab, measureTarget]);

  const handleClose = useCallback(() => {
    setTrack(null);
    setIndex(0);
    setSpot(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (track && e.key === 'ArrowRight') {
        if (index < steps.length - 1) setIndex((i) => i + 1);
        else handleClose();
      } else if (track && e.key === 'ArrowLeft') {
        if (index > 0) setIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, track, index, steps.length, handleClose]);

  if (!open) return null;

  // Track chooser modal before step 1
  if (!track) {
    return (
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-label="Choose Interactive Guided Tour"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div className="w-full max-w-[520px] rounded-2xl border border-[#00F0FF]/35 bg-[#090C16] p-6 shadow-[0_0_60px_rgba(0,240,255,0.16)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00F0FF]/40 bg-[#00F0FF]/15 text-[#00F0FF]">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">Interactive Terminal Tour</h2>
                  <span className="rounded bg-[#B829EA]/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D8B4FE]">
                    firststep.js
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Pick a guided track tailored to your experience level.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close tour chooser"
              className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setTrack('simple');
                setIndex(0);
              }}
              className="group flex flex-col items-start rounded-xl border border-[#14F195]/35 bg-[#14F195]/[0.06] p-4 text-left transition hover:border-[#14F195]/70 hover:bg-[#14F195]/[0.12]"
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14F195]/20 text-[#14F195]">
                  <Rocket className="h-4 w-4" />
                </span>
                <span className="font-mono text-[10px] font-bold text-[#14F195]">5 STEPS · 30s</span>
              </div>
              <h3 className="mt-3 text-sm font-bold text-white group-hover:text-[#14F195]">
                Simple Tour
              </h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                Fast overview for first-time visitors & quick reviews: modes, radar, live swaps, and
                Sovereign Scan.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setTrack('advanced');
                setIndex(0);
              }}
              className="group flex flex-col items-start rounded-xl border border-[#00F0FF]/35 bg-[#00F0FF]/[0.06] p-4 text-left transition hover:border-[#00F0FF]/70 hover:bg-[#00F0FF]/[0.12]"
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00F0FF]/20 text-[#00F0FF]">
                  <GraduationCap className="h-4 w-4" />
                </span>
                <span className="font-mono text-[10px] font-bold text-[#00F0FF]">8 STEPS · 90s</span>
              </div>
              <h3 className="mt-3 text-sm font-bold text-white group-hover:text-[#00F0FF]">
                Advanced Tour
              </h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                Deep-dive for judges & power traders: 5 Hard Gates, Gaussian LVR, Redeem Pair, CU
                telemetry, /blink & Teleprompter.
              </p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pct = Math.round(((index + 1) / steps.length) * 100);
  const isLast = index === steps.length - 1;

  // Smart card position right beneath the spotlighted header item, clamped to viewport
  const cardStyle: React.CSSProperties = spot
    ? {
        position: 'fixed',
        top: Math.min(
          typeof window !== 'undefined' ? window.innerHeight - 280 : 200,
          spot.top + spot.height + 16
        ),
        left: Math.max(
          16,
          Math.min(
            (typeof window !== 'undefined' ? window.innerWidth : 1024) - 416,
            spot.left + spot.width / 2 - 200
          )
        ),
      }
    : {
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };

  return (
    <div className="fixed inset-0 z-[110]" role="dialog" aria-modal="true">
      {/* Dark backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px] transition-opacity"
        onClick={handleClose}
      />

      {/* Glowing spotlight frame around the targeted element */}
      {spot && (
        <div
          className="pointer-events-none fixed rounded-xl border-2 border-[#00F0FF] shadow-[0_0_0_9999px_rgba(3,5,12,0.58),0_0_28px_rgba(0,240,255,0.65)] transition-all duration-300"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
          }}
        />
      )}

      {/* Floating Tour Card */}
      <div
        style={cardStyle}
        className="z-[115] w-[min(400px,calc(100vw-32px))] rounded-2xl border border-[#00F0FF]/45 bg-[#0A0E1B]/95 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl transition-all duration-300"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#00F0FF]/35 bg-[#00F0FF]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#00F0FF]">
              <Sparkles className="h-3 w-3" />
              {current?.badge}
            </span>
            <button
              type="button"
              onClick={() => {
                setTrack(track === 'simple' ? 'advanced' : 'simple');
                setIndex(0);
              }}
              className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] text-slate-400 hover:border-white/25 hover:text-white"
            >
              Switch to {track === 'simple' ? 'Advanced' : 'Simple'}
            </button>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close tour"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-3 text-base font-bold text-white">{current?.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{current?.body}</p>

        {current?.tip && (
          <div className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 font-mono text-[10px] leading-snug text-amber-200">
            TIP: {current.tip}
          </div>
        )}

        {current?.linkHref && (
          <a
            href={current.linkHref}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[#14F195]/40 bg-[#14F195]/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#14F195] hover:bg-[#14F195]/20"
          >
            {current.linkLabel}
          </a>
        )}

        {/* Progress Bar */}
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#00F0FF] to-[#14F195] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Footer nav */}
        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-slate-400">
            {track === 'simple' ? 'Simple' : 'Advanced'} · {index + 1} / {steps.length}
          </span>
          <div className="flex items-center gap-1.5">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) handleClose();
                else setIndex((i) => i + 1);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#00F0FF] to-[#14F195] px-3 py-1.5 text-xs font-bold text-[#050810] hover:brightness-110"
            >
              {isLast ? 'Finish Tour' : 'Next'}
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
