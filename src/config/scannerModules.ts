import type { LucideIcon } from 'lucide-react';
import {
  BellRing,
  Crown,
  Droplet,
  FileSearch,
  Fingerprint,
  Network,
  Orbit,
  ShieldHalf,
} from 'lucide-react';

/**
 * Feed tabs that the scanner rail can arm. Structurally identical to the
 * `LeftFeedTab` union inside TradingTerminal, kept here so the rail can be
 * reused without importing the terminal (which would be circular).
 */
export type LeftFeedTab =
  | 'pump'
  | 'smart_money'
  | 'poly_arb'
  | 'binary'
  | 'pm_amm_arena'
  | 'perps';

export type ScannerModuleId =
  | 'smart_money'
  | 'cabal_cluster'
  | 'alpha_wallets'
  | 'forensics'
  | 'whale_alerts'
  | 'liquidity_sniper'
  | 'mev_shield'
  | 'token_audit';

export interface ScannerModule {
  id: ScannerModuleId;
  /** Card heading, split into the manual line breaks the art uses. */
  nameLines: [string, string];
  /** Two short metric labels pinned to the card foot. */
  footer: [string, string];
  icon: LucideIcon;
  /** Long label shown in the detail strip under the rail. */
  title: string;
  /** One-line plain-English explanation of what the module actually does. */
  blurb: string;
  /** Feed tab this module drives, when it maps onto one. */
  feedTab?: LeftFeedTab;
  /** Whether arriving on `feedTab` should visually arm this card. */
  armsOnTab?: boolean;
}

/**
 * The eight scanner modules, ordered to mirror the reference rail:
 * cyan → pink → emerald → violet → blue → magenta → green → indigo.
 *
 * Every module maps to logic that already ships in this app — none of these
 * are decorative placeholders:
 *  · smart_money   → src/lib/screener/clusterDetector.ts (Organic Co-Buy)
 *  · cabal_cluster → Cabal Score 0–100 (never a boolean)
 *  · alpha_wallets → src/lib/screener/alphaWallets.ts (copy lag + overlap)
 *  · forensics     → /api/alpha/inspect, src/lib/solscan.ts
 *  · whale_alerts  → src/lib/smartAlerts.ts (built-in + custom rules)
 *  · liquidity     → pm-AMM fee-yield vs LVR desk
 *  · mev_shield    → shielded execution mode
 *  · token_audit   → 5 Hard Gates in src/lib/screener/scoring.ts
 */
export const SCANNER_MODULES: ScannerModule[] = [
  {
    id: 'smart_money',
    nameLines: ['Smart', 'Money'],
    footer: ['Conviction', 'Notify Tier'],
    icon: Crown,
    title: 'Smart Money — High-Conviction Wallet Flow',
    blurb: 'Ranks wallets by realised hit-rate, then tiers every fresh entry by conviction.',
    feedTab: 'smart_money',
    armsOnTab: true,
  },
  {
    id: 'cabal_cluster',
    nameLines: ['Cabal', 'Cluster'],
    footer: ['Same Funder', 'Linked Slots'],
    icon: Network,
    title: 'Cabal Cluster — Coordinated Wallet Detection',
    blurb: 'Scores 0–100 whether co-buyers share a funder, slot, or uniform buy size.',
    feedTab: 'smart_money',
  },
  {
    id: 'alpha_wallets',
    nameLines: ['Alpha', 'Wallets'],
    footer: ['Copy Lag', 'Overlap Matrix'],
    icon: Orbit,
    title: 'Alpha Wallets — Copy Lag & Overlap Matrix',
    blurb: 'Measures copy delay and price drift during it, flagging pairs ≥65% overlap.',
    feedTab: 'smart_money',
  },
  {
    id: 'forensics',
    nameLines: ['On-Chain', 'Forensics'],
    footer: ['Cluster Trace', 'Funding Path'],
    icon: Fingerprint,
    title: 'On-Chain Forensics — Funding Path Trace',
    blurb: 'Walks signatures and balances to expose the funding chain behind a mint.',
    feedTab: 'smart_money',
  },
  {
    id: 'whale_alerts',
    nameLines: ['Whale', 'Alerts'],
    footer: ['Volume Trigger', 'Wallet Tracker'],
    icon: BellRing,
    title: 'Whale Alerts — Rule-Driven Notifications',
    blurb: 'Built-in and custom thresholds fire on score, odds, funding, curve, or flow.',
    feedTab: 'smart_money',
  },
  {
    id: 'liquidity_sniper',
    nameLines: ['Liquidity', 'Sniper'],
    footer: ['Fee / LVR', 'Pool Depth'],
    icon: Droplet,
    title: 'Liquidity Sniper — Fee Yield vs LVR',
    blurb: 'Only surfaces pools where earned fees beat adverse selection cost.',
    feedTab: 'pm_amm_arena',
    armsOnTab: true,
  },
  {
    id: 'mev_shield',
    nameLines: ['MEV', 'Shield'],
    footer: ['Shielded Route', 'Slippage Cap'],
    icon: ShieldHalf,
    title: 'MEV Shield — Shielded Execution',
    blurb: 'Routes orders shielded with a hard slippage cap so size is not front-run.',
    feedTab: 'perps',
    armsOnTab: true,
  },
  {
    id: 'token_audit',
    nameLines: ['Token', 'Audit'],
    footer: ['Contract Scan', 'Risk Score'],
    icon: FileSearch,
    title: 'Token Audit — Hard Gate Checklist',
    blurb: 'Dev, bundler, top-10, buyer count, and buy/sell ratio must all clear.',
    feedTab: 'pump',
    armsOnTab: true,
  },
];

export const DEFAULT_SCANNER_MODULE_ID: ScannerModuleId = 'token_audit';
