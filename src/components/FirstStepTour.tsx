'use client';

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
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
    body: 'Switch cleanly between zero-risk Paper trading, a 1-click Devnet Burner wallet, or your own Phantom/Solflare wallet here. Each mode strictly isolates its own balance.',
    tip: 'Use ← / → arrow keys or Esc anytime to navigate this tour.',
    selector: '[data-tour="mode-switcher"]',
    tab: 'screener',
  },
  {
    id: 'discover',
    badge: 'Step 2 · Signal Radar',
    title: 'Discover High-Conviction Setups',
    body: 'Inspect live Pump.fun graduations, Cross-Venue Polymarket Arbitrage spreads, and Smart Money flows. Measured on-chain facts are tagged separately from modelled estimates.',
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
    body: 'Real Solana Devnet Gaussian LVR prediction pools (@pm-amm/sdk). Claim free 1,000 mUSDC faucet tokens, simulate exact Compute Units, execute swaps, or provide dynamic LP.',
    selector: '[data-tour="nav-pmamm"]',
    tab: 'pmamm',
  },
  {
    id: 'portfolio',
    badge: 'Step 5 · Ownership & Proof',
    title: 'Portfolio, Redeem Pair & Sovereign Scan',
    body: 'Manage open positions, redeem matched YES+NO pairs 1:1 into mUSDC (even on expired markets!), and verify every TX signature inside our built-in Sovereign Scanner (/scanner).',
    selector: '[data-tour="nav-portfolio"]',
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
    body: 'Paper runs off-chain simulated margin ($10k virtual). Burner generates an ephemeral Devnet keypair in-browser for zero-extension signing. Devnet connects Phantom/Solflare via Wallet Adapter.',
    tip: 'Balances in the navbar chip strictly reflect the active mode — never mixed.',
    selector: '[data-tour="mode-switcher"]',
    tab: 'screener',
  },
  {
    id: 'adv-gates',
    badge: '2/8 · Pump.fun 5 Hard Gates',
    title: 'Measured vs Modelled Token Screening',
    body: 'Discover enforces safety gates (mint/freeze authority, liquidity velocity, holder concentration). Live upstream concentration shows a Measured badge instead of a synthetic guess.',
    selector: '[data-tour="nav-screener"]',
    tab: 'screener',
  },
  {
    id: 'adv-binary',
    badge: '3/8 · Binary Odds & Cross-Venue Arb',
    title: 'LMSR Pricing & Arbitrage Scanner',
    body: 'Compare implied probability curves against Polymarket spreads. Use the Order Ticket Exit Plan to stress-test take-profit levels and adverse slippage before committing capital.',
    selector: '[data-tour="nav-binary"]',
    tab: 'binary',
  },
  {
    id: 'adv-perps',
    badge: '4/8 · Attention Velocity Perps',
    title: '0–100 Mindshare Index (Simulated)',
    body: 'Trade narrative momentum directly on an index scaled 0 to 100. All simulated engines carry transparent labels so reviewers always know what settles on-chain vs in-browser.',
    selector: '[data-tour="nav-perps"]',
    tab: 'perps',
  },
  {
    id: 'adv-pmamm-lvr',
    badge: '5/8 · @pm-amm/sdk On-Chain Core',
    title: 'Gaussian LVR Pools & Swap CU Telemetry',
    body: 'Live Devnet program GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y. Run pre-trade swap simulations for exact Compute Units (CU) consumed before signing, or provide dynamic LP.',
    selector: '[data-tour="nav-pmamm"]',
    tab: 'pmamm',
  },
  {
    id: 'adv-blink',
    badge: '6/8 · Solana Actions v2.2.1',
    title: 'Self-Hosted Interactive /blink & HD OG Cards',
    body: 'Because third-party viewers like dial.to can pause, /blink calls our own /api/actions/pm-amm endpoint, renders crisp satori+sharp OG cards (800×800 icon + 4s timeout guard), and signs swaps inline.',
    selector: '[data-tour="balance-chip"]',
    tab: 'pmamm',
    linkHref: '/blink?cluster=devnet',
    linkLabel: 'Try /blink Page ↗',
  },
  {
    id: 'adv-redeem',
    badge: '7/8 · Ownership Control',
    title: 'Redeem Pair (YES+NO → 1:1 mUSDC) in Portfolio',
    body: 'Located inside Portfolio as an ownership exit control: burn equal YES & NO shares directly via @pm-amm/sdk redeemPair with live Sim CU telemetry — always valid even on expired, unresolved markets!',
    tip: 'Even when swap locks with MarketExpired, complete-set 1:1 exit remains open.',
    selector: '[data-tour="portfolio-redeem"]',
    tab: 'portfolio',
  },
  {
    id: 'adv-scanner-coffee',
    badge: '8/8 · Sovereign Scan & Support',
    title: 'In-App Explorer (/scanner) & Founder Coffee',
    body: 'Every real Devnet receipt opens in our own RPC-backed Sovereign Scanner (/scanner/tx, /account, /token). Enjoying the terminal? Tap the amber Coffee button anytime.',
    selector: '[data-tour="coffee-btn"]',
    tab: 'portfolio',
    linkHref: '/scanner?cluster=devnet',
    linkLabel: 'Launch Sovereign Scan ↗',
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
  radius: number;
}

/**
 * Crisp SVG-mask spotlight tour (nextstepjs-style cutout, zero external bundle bloat).
 * The highlighted target sits inside a TRUE transparent cutout hole — 100% bright,
 * sharp, and unblurred while only the surrounding page is dimmed.
 */
export function FirstStepTour({ open, onClose, onSelectTab }: FirstStepTourProps) {
  const maskId = useId().replace(/:/g, '');
  const [track, setTrack] = useState<TourTrack | null>(null);
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState<SpotRect | null>(null);
  const [vw, setVw] = useState(1280);
  const [vh, setVh] = useState(800);

  const steps = useMemo(
    () => (track === 'advanced' ? ADVANCED_STEPS : SIMPLE_STEPS),
    [track]
  );
  const current = track ? steps[index] : null;

  const measureTarget = useCallback((selector?: string, shouldScroll = false) => {
    if (typeof window === 'undefined') return;
    setVw(window.innerWidth);
    setVh(window.innerHeight);

    if (!selector) {
      setSpot(null);
      return;
    }
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) {
      setSpot(null);
      return;
    }

    const applyRect = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSpot(null);
        return;
      }
      const pad = 7;
      setSpot({
        top: Math.max(4, rect.top - pad),
        left: Math.max(4, rect.left - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
        radius: 14,
      });
    };

    const rect = el.getBoundingClientRect();
    const outOfView = rect.top < 10 || rect.bottom > window.innerHeight - 10;
    if (shouldScroll && outOfView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(applyRect, 260);
    } else {
      applyRect();
    }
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
    const t1 = window.setTimeout(() => measureTarget(current.selector, true), 160);
    const t2 = window.setTimeout(() => measureTarget(current.selector, false), 420);
    const onResize = () => measureTarget(current.selector, false);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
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
        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Choose Interactive Guided Tour"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div className="w-full max-w-[520px] rounded-2xl border border-[#00F0FF]/45 bg-[#090C16] p-6 shadow-[0_0_60px_rgba(0,240,255,0.18)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00F0FF]/40 bg-[#00F0FF]/15 text-[#00F0FF]">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">Interactive Quick Tour</h2>
                  <span className="rounded bg-[#00F0FF]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#00F0FF]">
                    SPOTLIGHT
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Pick a crisp spotlight walkthrough tailored to your pace.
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
              className="group flex flex-col items-start rounded-xl border border-[#14F195]/40 bg-[#14F195]/[0.07] p-4 text-left transition hover:border-[#14F195]/80 hover:bg-[#14F195]/[0.14]"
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
                Fast overview for first-time visitors: execution modes, radar, live pm-AMM, and
                Sovereign Scan.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setTrack('advanced');
                setIndex(0);
              }}
              className="group flex flex-col items-start rounded-xl border border-[#00F0FF]/40 bg-[#00F0FF]/[0.07] p-4 text-left transition hover:border-[#00F0FF]/80 hover:bg-[#00F0FF]/[0.14]"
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
                Deep-dive: 5 Hard Gates, Gaussian LVR, Swap CU telemetry, Portfolio Redeem Pair,
                self-hosted /blink &amp; /scanner.
              </p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pct = Math.round(((index + 1) / steps.length) * 100);
  const isLast = index === steps.length - 1;
  const cardWidth = Math.min(400, vw - 24);
  const estimatedCardH = 265;

  // Smart card placement: below target if room, else above, never covering the spotlight cutout!
  let cardStyle: React.CSSProperties;
  if (spot) {
    const spaceBelow = vh - (spot.top + spot.height);
    const placeBelow = spaceBelow >= estimatedCardH + 20 || spot.top < estimatedCardH + 20;
    const rawTop = placeBelow
      ? Math.min(vh - estimatedCardH - 12, spot.top + spot.height + 16)
      : Math.max(12, spot.top - estimatedCardH - 16);
    const rawLeft = Math.max(
      12,
      Math.min(vw - cardWidth - 12, spot.left + spot.width / 2 - cardWidth / 2)
    );
    cardStyle = { position: 'fixed', top: rawTop, left: rawLeft, width: cardWidth };
  } else {
    cardStyle = {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: cardWidth,
    };
  }

  return (
    <div className="fixed inset-0 z-[110]" role="dialog" aria-modal="true">
      {/* True SVG Mask Cutout — ONLY outside the spotlight is dimmed; target is 100% BRIGHT & SHARP (0px blur!) */}
      <svg
        className="fixed inset-0 h-full w-full cursor-pointer"
        width={vw}
        height={vh}
        onClick={handleClose}
        aria-hidden="true"
      >
        <defs>
          <mask id={`tour-mask-${maskId}`}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {spot && (
              <rect
                x={spot.left}
                y={spot.top}
                width={spot.width}
                height={spot.height}
                rx={spot.radius}
                ry={spot.radius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(2, 5, 14, 0.76)"
          mask={`url(#tour-mask-${maskId})`}
        />
      </svg>

      {/* Razor-sharp luminous ring AROUND the completely clear target */}
      {spot && (
        <div
          className="pointer-events-none fixed rounded-[14px] border-2 border-[#00F0FF] shadow-[0_0_0_2px_rgba(255,255,255,0.22),0_0_28px_rgba(0,240,255,0.75)] transition-all duration-300"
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
        className="z-[115] rounded-2xl border border-[#00F0FF]/55 bg-[#0A0E1B] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.85)] transition-all duration-300"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#00F0FF]/40 bg-[#00F0FF]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#00F0FF]">
              <Sparkles className="h-3 w-3" />
              {current?.badge}
            </span>
            <button
              type="button"
              onClick={() => {
                setTrack(track === 'simple' ? 'advanced' : 'simple');
                setIndex(0);
              }}
              className="rounded-md border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] text-slate-300 hover:border-white/30 hover:text-white"
            >
              {track === 'simple' ? '→ Advanced' : '→ Simple'}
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
        <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{current?.body}</p>

        {current?.tip && (
          <div className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 font-mono text-[10px] leading-snug text-amber-200">
            TIP: {current.tip}
          </div>
        )}

        {current?.linkHref && (
          <a
            href={current.linkHref}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[#14F195]/45 bg-[#14F195]/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#14F195] hover:bg-[#14F195]/20"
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
