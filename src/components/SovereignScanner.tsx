'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  BellRing,
  ChevronRight,
  Crown,
  Droplet,
  FileSearch,
  Fingerprint,
  Gauge,
  GitBranch,
  Hexagon,
  Network,
  Orbit,
  PieChart,
  Radar,
  ScrollText,
  ShieldAlert,
  ShieldHalf,
  Timer,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_SCANNER_MODULE_ID,
  SCANNER_MODULES,
  type LeftFeedTab,
  type ScannerModuleId,
} from '@/config/scannerModules';

/**
 * Per-card neon palette. Each module owns a hue pair so the rail reads as a
 * spectrum (cyan → violet → emerald) like the reference art, instead of a
 * wall of identical borders.
 */
interface CardSkin {
  /** Primary hue for the border rim + heading. */
  rim: string;
  /** Deeper secondary used in the body wash. */
  wash: string;
  /** Card-wide glow on hover. */
  glow: string;
  /** Text colour for the two footer labels. */
  foot: string;
}

const SKINS: Record<ScannerModuleId, CardSkin> = {
  smart_money: {
    rim: '0,240,255',
    wash: '14,116,144',
    glow: '0,240,255',
    foot: '125,211,252',
  },
  cabal_cluster: {
    rim: '236,72,153',
    wash: '131,24,67',
    glow: '236,72,153',
    foot: '249,168,212',
  },
  alpha_wallets: {
    rim: '20,241,149',
    wash: '6,95,70',
    glow: '20,241,149',
    foot: '110,231,183',
  },
  forensics: {
    rim: '168,85,247',
    wash: '59,7,100',
    glow: '168,85,247',
    foot: '216,180,254',
  },
  whale_alerts: {
    rim: '56,189,248',
    wash: '7,89,133',
    glow: '56,189,248',
    foot: '147,197,253',
  },
  liquidity_sniper: {
    rim: '217,70,239',
    wash: '112,26,117',
    glow: '217,70,239',
    foot: '240,171,252',
  },
  mev_shield: {
    rim: '52,211,153',
    wash: '6,78,59',
    glow: '52,211,153',
    foot: '167,243,208',
  },
  token_audit: {
    rim: '129,140,248',
    wash: '49,46,129',
    glow: '129,140,248',
    foot: '199,210,254',
  },
};

/**
 * Hologram wireframe: faint concentric rings + hex lattice drawn behind the
 * glyph. Purely decorative — `aria-hidden` and pointer-events-none.
 */
function HologramBackdrop({ rgb, uid }: { rgb: string; uid: string }) {
  const gradId = `hg-${uid}`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.5]"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor={`rgb(${rgb})`} stopOpacity="0.30" />
          <stop offset="70%" stopColor={`rgb(${rgb})`} stopOpacity="0.05" />
          <stop offset="100%" stopColor={`rgb(${rgb})`} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${gradId})`} />
      {/* concentric scan rings */}
      {[16, 30, 44].map((r) => (
        <circle
          key={r}
          cx="50"
          cy="44"
          r={r}
          fill="none"
          stroke={`rgb(${rgb})`}
          strokeWidth="0.35"
          strokeOpacity="0.35"
          strokeDasharray={r === 30 ? '2 3' : undefined}
        />
      ))}
      {/* radial ticks */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const x1 = 50 + Math.cos(a) * 44;
        const y1 = 44 + Math.sin(a) * 44;
        const x2 = 50 + Math.cos(a) * 48;
        const y2 = 44 + Math.sin(a) * 48;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={`rgb(${rgb})`}
            strokeWidth="0.5"
            strokeOpacity="0.45"
          />
        );
      })}
      {/* hex lattice floor */}
      {[72, 84, 96].map((y) => (
        <g key={y}>
          <line
            x1="0"
            y1={y}
            x2="100"
            y2={y}
            stroke={`rgb(${rgb})`}
            strokeWidth="0.25"
            strokeOpacity="0.28"
          />
          {Array.from({ length: 7 }).map((_, i) => (
            <line
              key={i}
              x1={i * 16}
              y1={y}
              x2={i * 16 + 8}
              y2={y + 6}
              stroke={`rgb(${rgb})`}
              strokeWidth="0.25"
              strokeOpacity="0.24"
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

export interface SovereignScannerProps {
  /** Currently active feed tab, so the matching card can show an "armed" state. */
  activeTab?: LeftFeedTab;
  /** Called when a module card is picked. */
  onEnterModule?: (moduleId: ScannerModuleId) => void;
  className?: string;
}

/**
 * Sovereign Scanner — a horizontal rail of eight holographic scanner modules.
 *
 * Each card maps 1:1 onto a capability that already exists in the app
 * (gates, cabal scoring, alpha-lag, alerts, LP yield, verified builds), so the
 * rail is a navigation surface over real logic rather than decoration.
 */
export function SovereignScanner({
  activeTab,
  onEnterModule,
  className = '',
}: SovereignScannerProps) {
  const [selected, setSelected] = useState<ScannerModuleId>(DEFAULT_SCANNER_MODULE_ID);

  // A tab with a natural owner (pump → Token Audit, pm-AMM → Liquidity Sniper,
  // perps → MEV Shield, smart money → Smart Money) arms that card. Tabs with no
  // single owner keep whatever the user last tapped.
  const activeId = useMemo<ScannerModuleId>(() => {
    const owner = SCANNER_MODULES.find(
      (m) => m.armsOnTab && m.feedTab === activeTab,
    );
    return owner?.id ?? selected;
  }, [activeTab, selected]);

  const activeModule =
    SCANNER_MODULES.find((m) => m.id === activeId) ?? SCANNER_MODULES[0];
  const ActiveIcon = activeModule.icon;

  return (
    <section
      aria-label="Sovereign Scanner modules"
      className={`glass-card overflow-hidden rounded-2xl p-3 sm:p-3.5 ${className}`}
    >
      {/* ---------- header ---------- */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#00F0FF]/40 bg-[#00F0FF]/10">
            <Radar className="h-4 w-4 text-[#00F0FF]" />
            <span className="absolute inset-0 animate-ping rounded-lg border border-[#00F0FF]/25" />
          </span>
          <div className="min-w-0">
            <h2 className="flex items-center gap-1.5 truncate font-mono text-xs font-bold uppercase tracking-wider text-white">
              Sovereign Scanner
              <span className="hidden items-center gap-1 rounded-full border border-[#14F195]/35 bg-[#14F195]/10 px-1.5 py-px font-mono text-[8px] font-bold tracking-normal text-[#14F195] sm:inline-flex">
                <Activity className="h-2.5 w-2.5" />8 MODULES
              </span>
            </h2>
            <p className="truncate text-[10px] text-slate-400">
              Tap a module to arm it · same on-chain gates used by the terminal
            </p>
          </div>
        </div>
        <span className="hidden shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] text-slate-300 sm:inline">
          net EV after fees
        </span>
      </div>

      {/* ---------- the rail ---------- */}
      <div className="sp-rail no-scrollbar -mx-1 gap-2.5 px-1 pb-1">
        {SCANNER_MODULES.map((mod) => {
          const skin = SKINS[mod.id];
          const Icon = mod.icon;
          const armed = mod.id === activeId;
          return (
            <button
              key={mod.id}
              type="button"
              aria-pressed={armed}
              onClick={() => {
                setSelected(mod.id);
                onEnterModule?.(mod.id);
              }}
              className="group relative w-[118px] shrink-0 overflow-hidden rounded-xl border text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 sm:w-[132px]"
              style={{
                aspectRatio: '0.66',
                borderColor: `rgba(${skin.rim}, ${armed ? 0.95 : 0.34})`,
                background: `linear-gradient(168deg, rgba(${skin.rim},0.20) 0%, rgba(${skin.wash},0.50) 26%, rgba(10,9,20,0.95) 62%, rgba(7,7,13,0.99) 100%)`,
                boxShadow: armed
                  ? `inset 0 1px 0 rgba(255,255,255,0.16), 0 0 0 1px rgba(${skin.rim},0.5), 0 10px 30px rgba(${skin.glow},0.30)`
                  : `inset 0 1px 0 rgba(255,255,255,0.08), 0 8px 20px rgba(0,0,0,0.45)`,
              }}
            >
              <HologramBackdrop rgb={skin.rim} uid={mod.id} />

              {/* glassy inner edge */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[1.5px] rounded-[10px]"
                style={{
                  boxShadow: `inset 0 0 0 1px rgba(${skin.rim},${armed ? 0.30 : 0.14}), inset 0 -30px 40px -20px rgba(0,0,0,0.7)`,
                }}
              />

              {/* top inner rim light */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px"
                style={{
                  background: `linear-gradient(90deg, transparent, rgba(${skin.rim},0.85), transparent)`,
                }}
              />

              <span className="relative z-10 flex h-full flex-col items-center px-1.5 pb-1.5 pt-2">
                {/* name */}
                <span
                  className="text-center font-mono text-[9.5px] font-bold uppercase leading-[1.15] tracking-[0.08em] sm:text-[10px]"
                  style={{ color: `rgb(${skin.foot})` }}
                >
                  {mod.nameLines.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </span>

                {/* glyph badge */}
                <span className="relative mt-1.5 flex flex-1 items-center justify-center">
                  <span
                    className="absolute h-[46px] w-[46px] rounded-full blur-[10px] transition-opacity duration-200 group-hover:opacity-100 sm:h-[52px] sm:w-[52px]"
                    style={{
                      background: `radial-gradient(circle, rgba(${skin.rim},0.55), transparent 70%)`,
                      opacity: armed ? 0.95 : 0.55,
                    }}
                  />
                  <Icon
                    strokeWidth={1.25}
                    className="relative h-8 w-8 transition-transform duration-200 group-hover:scale-110 sm:h-9 sm:w-9"
                    style={{
                      color: `rgb(${skin.rim})`,
                      filter: `drop-shadow(0 0 6px rgba(${skin.rim},0.85))`,
                    }}
                  />
                </span>

                {/* footer metrics */}
                <span className="mt-auto grid w-full grid-cols-2 gap-0.5">
                  {mod.footer.map((label) => (
                    <span
                      key={label}
                      className="flex min-h-[22px] items-center justify-center rounded border border-white/[0.07] bg-black/45 px-0.5 py-0.5 text-center font-mono text-[6px] font-semibold uppercase leading-[1.1] tracking-tight sm:text-[6.5px]"
                      style={{ color: `rgba(${skin.foot},0.92)` }}
                    >
                      <span className="break-words">{label}</span>
                    </span>
                  ))}
                </span>
              </span>

              {/* armed tick */}
              {armed && (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 flex h-3 w-3 items-center justify-center rounded-full"
                  style={{ background: `rgb(${skin.rim})` }}
                >
                  <span className="h-1 w-1 rounded-full bg-[#07070D]" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ---------- selected module detail ---------- */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/30 px-2.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border"
            style={{
              borderColor: `rgba(${SKINS[activeModule.id].rim},0.45)`,
              background: `rgba(${SKINS[activeModule.id].rim},0.12)`,
            }}
          >
            <ActiveIcon
              className="h-3.5 w-3.5"
              style={{ color: `rgb(${SKINS[activeModule.id].rim})` }}
            />
          </span>
          <div className="min-w-0">
            <p className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-white">
              {activeModule.title}
            </p>
            <p className="sp-break truncate text-[10px] text-slate-400">
              {activeModule.blurb}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onEnterModule?.(activeModule.id)}
          className="clay-pill inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold text-white"
        >
          Open
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>
    </section>
  );
}
