'use client';

import Link from 'next/link';
import {
  Bell,
  BookOpen,
  Coffee,
  Compass,
  Droplets,
  KeyRound,
  Plus,
  Shield,
} from 'lucide-react';
import { OgPassStatus, hasOgAccess } from '@/lib/ogPass';
import { useExecutionMode } from '@/lib/executionMode';
import { ModeSwitcher } from './ModeSwitcher';
import { WalletButton } from './WalletButton';

export type HeaderTab = 'screener' | 'binary' | 'perps' | 'pmamm' | 'portfolio';

interface HeaderBarProps {
  activeTab: HeaderTab;
  onSelectTab: (tab: HeaderTab) => void;
  balanceUsd: number;
  onOpenDeposit: () => void;
  shieldedMode: boolean;
  onToggleShielded: () => void;
  activeAlertsCount: number;
  unreadEventsCount: number;
  onOpenAlerts: () => void;
  ogStatus: OgPassStatus;
  onOpenOgModal: () => void;
  onOpenTour?: () => void;
  onOpenCoffee?: () => void;
}

export function HeaderBar({
  activeTab,
  onSelectTab,
  balanceUsd,
  onOpenDeposit,
  shieldedMode,
  onToggleShielded,
  activeAlertsCount,
  unreadEventsCount,
  onOpenAlerts,
  ogStatus,
  onOpenOgModal,
  onOpenTour,
  onOpenCoffee,
}: HeaderBarProps) {
  const ogUnlocked = hasOgAccess(ogStatus);
  const { mode, activeOnChainPubkey, onChainBalances } = useExecutionMode();

  const tabs: Array<{ id: HeaderTab; label: string; short: string }> = [
    { id: 'screener', label: 'Discover', short: 'Discover' },
    { id: 'pmamm', label: '$PREDICT', short: '$PREDICT' },
    { id: 'portfolio', label: 'Portfolio', short: 'Portfolio' },
  ];

  // Show the balance belonging ONLY to the active mode!
  const balanceChipLabel =
    mode === 'paper'
      ? `$${balanceUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })} Paper Margin`
      : activeOnChainPubkey
        ? `${onChainBalances.mUsdc.toLocaleString('en-US', { maximumFractionDigits: 0 })} mUSDC · ${onChainBalances.sol.toFixed(2)} SOL`
        : `0 mUSDC · 0 SOL`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07070D]/90 backdrop-blur-xl">
      <div className="mx-auto max-w-[1680px] px-3 sm:px-6">
        <div className="flex min-h-[56px] flex-wrap items-center justify-between gap-x-2 gap-y-1 py-1.5 lg:min-h-[64px] xl:flex-nowrap lg:py-1">
          {/* Brand */}
          <Link href="/" className="group order-1 flex shrink-0 items-center gap-2">
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#00F0FF]/45 bg-[#0D0B1A] shadow-[0_0_20px_rgba(0,240,255,0.2)] transition-transform group-hover:scale-105">
              <img
                src="/images/logo-square.png"
                alt="Sovereign Predict"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="hidden items-center gap-1.5 md:flex">
              <span className="whitespace-nowrap text-[13px] font-bold tracking-[0.06em] text-white">
                SOVEREIGN PREDICT
              </span>
            </div>
          </Link>

          {/* Nav — desktop inline */}
          <nav
            aria-label="Sections"
            className="no-scrollbar order-3 hidden shrink-0 overflow-x-auto px-1 lg:order-2 lg:flex lg:w-auto lg:overflow-visible lg:px-0"
          >
            <div className="flex items-center gap-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-tour={`nav-${tab.id}`}
                  onClick={() => onSelectTab(tab.id)}
                  aria-current={(activeTab === tab.id || (tab.id === 'screener' && (activeTab === 'binary' || activeTab === 'perps'))) ? 'page' : undefined}
                  className={`whitespace-nowrap inline-flex h-9 items-center justify-center rounded-xl px-3 text-sm font-semibold transition active:scale-95 ${
                    (activeTab === tab.id || (tab.id === 'screener' && (activeTab === 'binary' || activeTab === 'perps')))
                      ? 'border border-[#00F0FF]/45 bg-[#00F0FF]/15 text-[#00F0FF]'
                      : 'border border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <Link
                href="/glossary"
                className="hidden items-center gap-1 h-9 whitespace-nowrap rounded-xl px-3 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-[#00F0FF] xl:inline-flex"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#B829EA]" />
                <span>Glossary</span>
              </Link>
            </div>
          </nav>

          {/* Controls */}
          <div className="no-scrollbar order-2 flex min-w-0 max-w-full items-center gap-1 overflow-x-auto sm:order-3 sm:gap-1.5">
            <button
              type="button"
              onClick={onOpenAlerts}
              title="Smart pattern alerts"
              aria-label={`Smart alerts (${activeAlertsCount} active)`}
              className="relative inline-flex h-9 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2 font-mono text-xs text-slate-200 transition hover:border-[#00F0FF]/40 active:scale-95 sm:px-2.5"
            >
              <Bell className="h-3.5 w-3.5 text-amber-400" />
              <span className="tabular-nums">{activeAlertsCount}</span>
              {unreadEventsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#14F195] px-1 font-mono text-[9px] font-bold text-black">
                  {unreadEventsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              data-tour="balance-chip"
              onClick={onOpenDeposit}
              title={
                mode === 'paper'
                  ? 'Virtual paper balance — click to top up'
                  : 'Active wallet Devnet mUSDC & SOL — click to fund or drip faucet'
              }
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2 font-mono text-[11px] font-bold text-white transition hover:border-[#00F0FF]/45 active:scale-95 tabular-nums sm:gap-1.5 sm:px-2.5 sm:text-xs"
            >
              <span className="max-w-[148px] truncate">{balanceChipLabel}</span>
              {mode === 'burner' ? (
                <span className="inline-flex items-center gap-1 text-amber-300"><Droplets className="h-3.5 w-3.5" /><span className="hidden xl:inline">Faucet</span></span>
              ) : (
                <Plus className="h-3.5 w-3.5 text-[#00F0FF]" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleShielded}
              title={
                shieldedMode
                  ? 'Sovereign Shield active (click to disable)'
                  : 'Enable Sovereign Shield'
              }
              className={`hidden h-9 items-center gap-1 rounded-xl border px-2 text-xs font-semibold transition active:scale-95 sm:inline-flex sm:px-2.5 ${
                shieldedMode
                  ? 'border-[#14F195]/50 bg-[#14F195]/15 text-[#14F195]'
                  : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Shield {shieldedMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenOgModal}
              title="Sovereign OG Pass utility"
              className={`hidden h-9 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 text-xs font-semibold transition active:scale-95 md:inline-flex ${
                ogUnlocked
                  ? 'border-[#B829EA]/60 bg-[#B829EA]/20 text-[#e5a8ff]'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-[#B829EA]/50'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">{ogUnlocked ? 'OG Active' : 'OG Pass'}</span>
            </button>

            {onOpenTour && (
              <button
                type="button"
                onClick={onOpenTour}
                title="Start Interactive Quick Tour (Simple / Advanced)"
                aria-label="Start interactive quick tour"
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#00F0FF]/55 bg-[#00F0FF]/15 px-2.5 text-xs font-bold text-[#00F0FF] shadow-[0_0_16px_rgba(0,240,255,0.2)] transition hover:border-[#00F0FF] hover:bg-[#00F0FF]/25 active:scale-95"
              >
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Quick Tour</span>
              </button>
            )}

            {onOpenCoffee && (
              <button
                type="button"
                data-tour="coffee-btn"
                onClick={onOpenCoffee}
                title="Buy Me a Coffee (Solana Mainnet)"
                aria-label="Buy Me a Coffee on Solana"
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-amber-500/45 bg-amber-500/15 px-2.5 text-xs font-semibold text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/25 active:scale-95"
              >
                <Coffee className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xl:inline">Coffee</span>
              </button>
            )}

            {/* Single Exclusive Mode Switcher */}
            <div data-tour="mode-switcher" className="flex shrink-0 items-center">
              <ModeSwitcher />
            </div>

            {/* Mode-Aware Wallet Action */}
            <WalletButton onOpenFaucet={onOpenDeposit} />
          </div>
        </div>
      </div>
    </header>
  );
}
