import { getSiteOrigin } from './siteOrigin';

export const TREASURY_WALLET = 'FiS6qMJDStCdmYFA1cAJLyJzyktkknDNLx62sAfNgLLT';
export const FOUNDER_COFFEE_WALLET = 'EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA';
export const SOVEREIGN_PREDICT_URL = getSiteOrigin();
export const SOVEREIGN_SCREENER_URL = 'https://sovereign-screener.vercel.app';

export type ClusterMode = 'mainnet-beta' | 'devnet';

export const RPC_ENDPOINTS: Record<ClusterMode, string[]> = {
  'mainnet-beta': [
    'https://solana-rpc.publicnode.com',
    'https://api.mainnet-beta.solana.com',
    'https://rpc.ankr.com/solana',
  ],
  devnet: [
    'https://api.devnet.solana.com',
    'https://solana-devnet-rpc.publicnode.com',
  ],
};

export const USE_OF_FUNDS = [
  {
    label: 'Core Smart Contracts & Audits',
    percent: 45,
    color: '#00F0FF',
    detail: 'Anchor LMSR & Attention Perp programs, formal verification, and external dual security audits.',
  },
  {
    label: 'Oracle & Indexing Infra',
    percent: 25,
    color: '#B829EA',
    detail: 'Pyth/Switchboard price feeds, attention telemetry pipelines, and low-latency RPC indexing.',
  },
  {
    label: 'Initial Market Liquidity',
    percent: 20,
    color: '#14F195',
    detail: 'Protocol-seeded LMSR depth and opening liquidity incentives across flagship Solana markets.',
  },
  {
    label: 'Operations & Growth',
    percent: 10,
    color: '#F59E0B',
    detail: 'Developer grants, AI Agent SDK hackathons, and ecosystem partnership onboarding.',
  },
] as const;

export const ROADMAP_PHASES = [
  {
    phase: 'Phase 01',
    status: 'Active Milestone',
    accent: '#14F195',
    title: 'Dual-Engine MVP & Devnet Core',
    summary: 'Ship interactive LMSR Binary & 0–100 Attention Index terminal, wallet onboarding, and live Solana Devnet pm-AMM Arena.',
    deliverables: [
      'Interactive LMSR pricing & slip-free simulation terminal',
      '0–100 Attention Mindshare Index model & synthetic sparklines',
      'Solana Wallet Adapter + WalletConnect (Reown AppKit) integration',
      'Live Devnet pm-AMM Arena (@pm-amm/sdk) + Sovereign Scan + /blink runner',
    ],
  },
  {
    phase: 'Phase 02',
    status: 'Next Milestone',
    accent: '#00F0FF',
    title: 'Anchor Programs, Oracles & Dual Audits',
    summary: 'Deploy audited Anchor settlement contracts with cryptographic oracle resolution and deterministic AMM curves.',
    deliverables: [
      'On-chain LMSR Binary Vaults & Attention Perp clearinghouse',
      'Pyth & Switchboard decentralized resolution feeds',
      'Independent dual security audits & public bug bounty',
      'Zero-MEV batch auction matcher for thin markets',
    ],
  },
  {
    phase: 'Phase 03',
    status: 'Upcoming Milestone',
    accent: '#B829EA',
    title: 'Mainnet-Beta & Permissionless Markets',
    summary: 'Unlock permissionless market creation, LP fee sharing, and native USDC/SOL collateral routing on Solana Mainnet.',
    deliverables: [
      'Mainnet-Beta launch with protocol-seeded liquidity pools',
      'Creator fee-rebate engine for high-volume market curators',
      'On-chain reputation & dispute-escalation council',
      'Mobile-first rapid position & notification terminal',
    ],
  },
  {
    phase: 'Phase 04',
    status: 'Horizon Milestone',
    accent: '#F59E0B',
    title: 'Cross-Margin Vaults & Autonomous Agent SDK',
    summary: 'Empower autonomous AI trading agents and institutional desks with unified cross-margin prediction & attention liquidity.',
    deliverables: [
      'TypeScript & Rust Autonomous Agent Trading SDK',
      'Unified cross-margin collateral across Binary & Attention books',
      'Composable index baskets & structured yield vaults',
      'Progressive transition to Sovereign Predict DAO governance',
    ],
  },
] as const;

export const PROTOCOL_DOCS = [
  {
    id: 'pitch-deck',
    title: 'Sovereign Predict Pitch Deck (v2)',
    badge: 'PDF · Overview',
    href: '/docs/Sovereign_Predict_Pitch_Deck-v2.pdf',
    description:
      'Executive overview covering dual-engine market architecture, Solana speed advantage, Devnet pm-AMM execution, and post-hackathon Wink roadmap.',
    highlights: ['Dual-Engine Thesis', 'Solana Sub-Second UX', 'Roadmap & Milestones'],
  },
  {
    id: 'whitepaper',
    title: 'Sovereign Predict Whitepaper (v2)',
    badge: 'PDF · Technical Spec',
    href: '/docs/Sovereign_Predict_Whitepaper_v2.pdf',
    description:
      'Deep mathematical specification of the Logarithmic Market Scoring Rule (LMSR), Attention Index oracle normalization, funding mechanics, and Anchor account design.',
    highlights: ['LMSR Cost Functions', '0–100 Attention Index Formula', 'Risk & Oracle Settlement'],
  },
] as const;
