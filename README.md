<div align="center">

![Sovereign Predict — Trade Truth. Monetize Attention.](./public/images/readme-hero-banner.png)

# Sovereign Predict

**Consumer-first, institutional-grade Solana _Discovery → Execution_ terminal for prediction markets & attention perps.**

_Built for the Solana Perps & Prediction Markets Hackathon_

[![Live Terminal](https://img.shields.io/badge/Live_Terminal-tspsp.vercel.app-00F0FF?style=for-the-badge&logo=vercel&logoColor=000)](https://tspsp.vercel.app)
[![Solana Devnet](https://img.shields.io/badge/Network-Solana_Devnet-14F195?style=for-the-badge&logo=solana&logoColor=000)](https://tspsp.vercel.app/scanner/account/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet)
[![Next.js 15](https://img.shields.io/badge/Next.js-15.1-FFFFFF?style=for-the-badge&logo=nextdotjs&logoColor=000)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=FFF)](https://www.typescriptlang.org)
[![Companion Hub](https://img.shields.io/badge/Wink_Hub_Preview-wink--ten--sigma-B829EA?style=for-the-badge)](https://wink-ten-sigma.vercel.app)

[Launch App](https://tspsp.vercel.app) · [60-Sec Judge Guide](#60-second-judge-walkthrough) · [Architecture](#architecture--execution-modes) · [Pitch Deck (PDF)](./public/docs/Sovereign_Predict_Pitch_Deck-v2.pdf) · [Whitepaper (PDF)](./public/docs/Sovereign_Predict_Whitepaper_v2.pdf) · [Glossary](https://tspsp.vercel.app/glossary)

</div>

---

## The Problem & Our Thesis

Traders chasing early Solana narratives juggle five disconnected tabs — token screeners, rug checkers, wallet trackers, prediction orderbooks, and spreadsheets — only to hit thin liquidity or zero pre-trade risk guards when it is time to execute.

**Sovereign Predict** unifies the entire loop into one fast terminal anchored by an **on-chain `$PREDICT` pm-AMM** on Solana Devnet:

1. **Discover** verified bonding-curve momentum, smart-money flows, and net-of-fee cross-market arbitrage from one scanner.
2. **Protect** every ticket with automated anti-rug hard gates, cabal cluster detection, risk-based position sizing, and pre-trade shock tests.
3. **Execute** binary YES/NO swaps, LP deposits, market creation, and claims directly on-chain via `@pm-amm/sdk` — with strict isolation between real Devnet signing and simulated Paper demos.

---

## Why `$PREDICT` pm-AMM?

![$PREDICT pm-AMM — Gaussian LVR Curve Engine](./public/images/banners/predict-pmamm.jpg)

| Property | Traditional CLOB | Static LMSR | **`$PREDICT` pm-AMM (On-Chain)** |
| --- | --- | --- | --- |
| **Long-tail liquidity** | Often thin / wide spreads | Continuous (simulated) | **Always-available pool execution** |
| **LVR / Expiry pricing** | Manual maker quoting | Static liquidity parameter | **Uniform LVR-aware Gaussian curve** |
| **Time-decay liquidity** | Manual LP rebalancing | None | **`L_eff = L_0 · √(T − t)`** |
| **YES ↔ NO rotation** | Cross book + double fees | Re-price both sides | **Zero-fee YES ↔ NO flips** |
| **Creator alignment** | None by default | Subsidized loss | **50% creator fee split** |

> **Transparency note:** All projected yield, EV, and spread figures in the UI are clearly labeled as **modeled values**. Realized on-chain state and transaction receipts are verified directly on Solscan Devnet.

---

## Architecture & Execution Modes

`ExecutionModeProvider` enforces **one globally exclusive execution mode** across the navbar, balances, order ticket, faucet, and portfolio. Real on-chain execution never silently falls back to a simulated fill.

| Mode | Signer | Settlement | Supported Engines |
| --- | --- | --- | --- |
| **`Devnet`** *(default)* | Phantom, Solflare, or WalletConnect | **Real Solana Devnet TXs** | On-chain `$PREDICT` pm-AMM (create, swap, LP, claim) |
| **`Burner`** | Isolated local browser keypair | **Real Solana Devnet TXs** | On-chain `$PREDICT` pm-AMM (fund via SOL & mUSDC faucet) |
| **`Paper`** | Simulated account | **Off-chain simulator** | Mindshare Perps, LMSR binaries, Polymarket arb, Paper pm-AMM desk |

```mermaid
flowchart LR
    subgraph Feeds["1 · Live Intelligence Feeds"]
        A1["DexScreener + PumpPortal WS"]
        A2["RugCheck + RPC Holders + Solscan"]
        A3["Polymarket Gamma API"]
        A4["Helius Alpha Webhooks"]
    end

    subgraph Brain["2 · Scoring & Risk Copilot"]
        B1["5 Hard Gates & 5 Pillars"]
        B2["Cabal Cluster Detector (0–100)"]
        B3["Cross-Engine Opportunity Radar"]
        B4["Safe Size + Exit Plan + Shock Test"]
    end

    subgraph Gate["3 · ExecutionModeProvider (Single Source of Truth)"]
        C1{"Active Mode"}
    end

    subgraph Exec["4 · Isolated Execution"]
        D1["Solana Devnet<br/>$PREDICT pm-AMM (@pm-amm/sdk)<br/>Wallet / Burner · Solscan Receipts"]
        D2["Paper Simulator<br/>Mindshare Perps & LMSR Binaries<br/>Oracle Keeper + Auto TP/SL"]
    end

    A1 & A2 & A3 & A4 --> B1 & B2 --> B3 --> B4 --> C1
    C1 -- "Devnet / Burner<br/>(On-Chain Only)" --> D1
    C1 -- "Paper<br/>(Simulated Only)" --> D2
```

---

## Core Terminal Modules

| Module | What It Does | Key Files |
| --- | --- | --- |
| **`$PREDICT` pm-AMM Arena** | Discover live Devnet pools, inspect quotes, create new markets, swap YES/NO, provide liquidity, claim payouts, and view non-blocking raw TX receipts on Solscan. | `src/components/PmAmmArena.tsx`, `src/lib/pmAmmHelpers.ts`, `src/lib/pmAmmStore.ts` |
| **Opportunity Radar** | One unified ranking across **Attention Alpha** (5/5 hard gates + organic co-buy), **Prediction Arb** (net of 2% fees + slippage), and **pm-AMM LP** (`fee yield − expected LVR` → `+EV YIELD`). 1-click load into ticket. | `src/lib/opportunityScanner.ts` |
| **Pump.fun Attention Radar** | Live DexScreener snapshot + optional `PumpPortal WS` real-time launch/graduation stream, enriched with RugCheck risk summary, largest-account concentration, and optional Solscan Pro v2 data. | `src/app/api/pumpfun/live`, `src/app/api/pumpfun/enrich` |
| **Smart-Money & Cabal Detector** | Co-buy & cabal cluster score (`0–100`, excluding CEX hot wallets), tracked alpha wallets, Helius webhook feed, and **1-click Hedge `$TOKEN`** (arms a 2x SHORT with a Safe exit plan). | `src/lib/screener/clusterDetector.ts`, `src/components/SmartMoneyPanel.tsx` |
| **Risk Copilot & Exit Engine** | Pre-trade guardrails (gate fails, cabal ≥ 65, liquidation proximity), `1% / 2% / 5%` **Safe Size** auto-sizer, payoff bar, `Safe / Balanced / Aggressive` Exit Plans, **Shock Test** (`−3.5 / +3.5 / −7.0`), `binaryGuard` auto TP/SL, and Oracle Keeper loop. | `src/lib/riskCopilot.ts`, `src/lib/exitEngine.ts`, `src/lib/binaryGuard.ts` |
| **Smart Alerts & Plain-English UX** | Custom `[metric] [operator] [value] for [duration]` alert rules with cooldowns, Web Audio chime, and Telegram push. Tap-friendly plain-English tooltips (`Harvest · Take Profit`, `Ember Guard · Stop Loss`, `Burnout · Liquidation`) + full `/glossary` and thumb-friendly mobile bottom nav / slide-up ticket. | `src/lib/smartAlerts.ts`, `src/config/terms.ts`, `src/app/glossary/page.tsx` |
| **Solana Actions (Blinks)** | Spec-compliant `actions.json` defaulting to live Devnet pm-AMM YES/NO swaps with dynamic `1200×630` HD odds OG cards (`?kind=pm-amm`). | `src/app/actions.json`, `src/app/api/actions/pm-amm`, `src/app/api/og` |

---

## 60-Second Judge Walkthrough

> **Demo safety:** On-chain actions use **Solana Devnet assets only** (no mainnet funds required). Paper mode uses simulated balances and never claims on-chain settlement.

### Track A — On-Chain Devnet Execution (`$PREDICT` pm-AMM)
1. Open **[tspsp.vercel.app](https://tspsp.vercel.app)** — the terminal starts in **`Devnet`** mode by default (or switch to **`Burner`** for an instant browser-local keypair).
2. Connect a Devnet wallet *(authorized evaluators with a judge passphrase can unlock the discreet demo signer inside **Connect Wallet**)* and top up test mUSDC via the integrated faucet if needed.
3. Open the **`pm-AMM`** tab, pick any live pool, and execute a YES/NO swap, LP deposit, or create a market.
4. Click the returned receipt to verify the transaction live on **Solscan Devnet**.

### Track B — Discovery, Risk Guardrails & Paper Simulator
1. Switch the top-bar toggle to **`Paper`**.
2. On **Best Setups Right Now**, click **step 1** in the Paper Demo bar (or any ranked radar card) to load the top signal into the order ticket.
3. Click **`1% risk`** under *Safe size* — amount, max loss, and the red/green **payoff bar** recalculate automatically from stop distance.
4. Expand **Exit Plan → Shock Test** to preview `−3.5 / +3.5 / −7.0` move outcomes, then submit **Long mindshare · guard armed**.
5. Open **Portfolio** to inspect all three engines plus the Oracle Keeper event log in one view.
6. Test **Smart-Money Radar → Hedge `$TOKEN`** on a high-cabal cluster to see the terminal automatically arm a **2x SHORT with a Safe exit plan**.

---

## On-Chain Addresses & Live API Surface

### Solana Devnet Contracts
| Entity | Address | Explorer |
| --- | --- | --- |
| **`$PREDICT` pm-AMM Program** | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` | [View on Sovereign Scan ↗](https://tspsp.vercel.app/scanner/account/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet) |
| **Devnet mUSDC Mint** | `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ` | [View on Sovereign Scan ↗](https://tspsp.vercel.app/scanner/token/3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ?cluster=devnet) |
| **Protocol Treasury** | `FiS6qMJDStCdmYFA1cAJLyJzyktkknDNLx62sAfNgLLT` | [View on Sovereign Scan ↗](https://tspsp.vercel.app/scanner/account/FiS6qMJDStCdmYFA1cAJLyJzyktkknDNLx62sAfNgLLT?cluster=devnet) |
| **Founder Coffee (Mainnet)** | `EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA` | [View on Sovereign Scan ↗](https://tspsp.vercel.app/scanner/account/EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA?cluster=mainnet-beta) |

### Key API Routes
| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/actions.json` | `GET` | Solana Actions discovery rules (Devnet pm-AMM only) |
| `/api/actions/pm-amm` | `GET` / `POST` | Live Devnet pm-AMM YES/NO Blink action (fail-closed on explicit `?market=`) |
| `/api/pumpfun/live` | `GET` | Boosted & active Pump.fun pair snapshot (DexScreener) |
| `/api/pumpfun/enrich` | `GET` | RugCheck + RPC holder concentration + optional Solscan Pro v2 |
| `/api/polymarket` | `GET` | Active 24h-volume Polymarket Gamma feed |
| `/api/pm-amm/faucet` | `POST` | Devnet mUSDC test-token faucet proxy |
| `/api/rpc` | `POST` | Hardened Solana JSON-RPC proxy (sequential failover, batch ≤ 10, rate-limited) |
| `/api/alerts/notify` | `POST` | Telegram alert relay (local preview by default; secret-gated when live) |
| `/api/webhooks/alpha` · `/helius` | `POST` | Real-time Helius webhook ingestion (fail-closed unless `HELIUS_WEBHOOK_SECRET` set) |
| `/api/og` | `GET` | Dynamic `satori + sharp` Open Graph & `800×800` Blink icon renderer |

> **Security Transparency:** See [`docs/SECURITY_SNAPSHOT.md`](./docs/SECURITY_SNAPSHOT.md) for the preliminary static review remediation log, residual limitations, and RPC key-rotation notes.

---

## Future Vision: Distribution & Trust Layer — Blink vs. Wink 😉👁️

> _Note: This hackathon submission is **Sovereign Predict** (the discovery & pm-AMM trading terminal above). Below is our **post-hackathon distribution & security roadmap** designed to make Sovereign Predict markets safely tradable anywhere on the open web._

![Future Vision — Blink vs Wink](./public/images/vision-blink-vs-wink.jpg)

### If You Ask Us: _"What’s the difference between a Blink and a Wink?"_

> **“A blink is closing and opening both eyes (usually an automatic reflex), while a wink is closing and opening just one eye (usually on purpose to send a signal).”**
>
> **Key Differences**
> - **Eyes used:** Blinking uses both eyes. Winking uses one eye.
> - **In prediction markets:** A standard **Blink** is a raw, automatic transaction link. A **Wink** is an **intentional, inspected signal** — sharing conviction only after passing deterministic spec, simulation, and safety checks.

Our early companion runner (**[Wink Hub Preview ↗](https://wink-ten-sigma.vercel.app)**) already unfurls live Sovereign Predict pm-AMM Actions with 7 custom skins, zero external `dial.to` dependency, an embeddable widget SDK, and a Chromium MV3 extension.

Next, we are building **Wink Protocol** as a three-layer security moat around social trading:

```mermaid
flowchart TB
    U["Shared Market Link / Social Feed<br/>(X · Discord · Embedded Web)"] --> I

    subgraph L1["1 · WINK INSPECTOR (14-Point Pre-Sign Gate)"]
        I["<b>9× Solana Action Spec Checks</b><br/>HTTP 200 JSON · CORS Origin · X-Action-Version<br/>CAIP-2 X-Blockchain-Ids · Expose Headers · Icon · Title · Desc · Actions<br/><br/><b>5× Deep Security Checks</b><br/>Sender Balance & Fee Payer · Domain & Punycode · Pre/Post Sim Diff<br/>Program/CPI Drainer Flags · TOCTOU Message Hash Lock"]
    end

    I -- "PASS + Signed Attestation" --> M{"Execution Path"}
    M -- "DeFi CPI (pm-AMM / Swaps)" --> G["<b>Wink Guard</b><br/>Atomic on-chain max-outflow assertion"]
    M -- "P2P / Commerce / Unverified" --> E["<b>Wink Escrow PDA</b><br/>Non-custodial vault · cooling-off · deadline self-refund"]

    I -- "FAIL / User Reports + SOL Bond" --> R

    subgraph L2["2 · OPTIMISTIC L2 STAGING WINDOW (24–72h)"]
        R["Soft-Quarantine Warning · Multi-Region Re-Check · Owner Appeal Window<br/><i>Batches 100+ verified verdicts off-chain instead of 1-by-1 L1 TXs</i>"]
    end

    R -- "Window Closes · 1 TX" --> J["<b>Sovereign Open Blink Registry (Blink Jail)</b><br/>32-byte Merkle Root on Solana L1 + Evidence CID"]
    J -- "30-Day Monthly Epoch" --> C["<b>Epoch Merkle Distributor</b><br/>Pull-based claim: $WINK SPL rewards + Soulbound Guardian Badge NFTs"]
```

### Key Economic & Anti-Abuse Design (Planned)
- **Self-Sustaining Verification Bonds:** Reporters stake SOL to flag high-risk hosts. Confirmed reports earn points + `$WINK` and receive a partial bond refund (**75%–90%** by Guardian tier, retaining a **10%–25%** non-refundable inspection fee to cover gas/RPC and deter self-scam cycling). Disproven reports return **25%** and slash **75%** into ops, bounty, and insurance pools.
- **Optimistic L2 Batching:** Verdicts and appeals settle inside a challenge window and commit to Solana L1 as a **single batched Merkle root**, cutting per-report L1 overhead by >99%.
- **Monthly Epoch Merkle Claims:** Rewards accumulate across a 30-day epoch and distribute pro-rata from a capped pool via user-initiated pull claims (zero protocol ATA-rent subsidy).
- **Soulbound Guardian Badges:** Top accurate reporters unlock `NonTransferable` Token-2022 NFTs (*Blink Scout → Inspector Sentinel → Jail Warden → Sovereign Judge*) that lower inspection fees and enable appeal governance.

### Live Roadmap Radar

_Tracking our route from live Devnet discovery & pm-AMM execution through the **beeping Blink / Wink live node** (`M2`), onward to Mainnet audits, 14-point inspection, Escrow, and Optimistic L2 batch settlement._

![Sovereign Predict — Animated Live Roadmap Radar](./public/images/roadmap-radar.gif)

### Ecosystem Roadmap
| Stage | Status | Focus |
| --- | --- | --- |
| **Hackathon MVP** | **Live (Devnet)** | Sovereign Predict terminal, single-mode `Devnet / Burner / Paper` isolation, `$PREDICT` pm-AMM arena, Opportunity Radar, Risk Copilot, Exit Engine, and live Solana Action endpoints. |
| **Phase 1 — Mainnet Launch** | Planned | Third-party smart contract audit, Mainnet-Beta seed liquidity pools, permissionless market creation, and deeper live oracle feeds. |
| **Phase 2 — Wink Inspector & Escrow** | In Preview | Companion Wink Hub + MV3 extension rollout, 14-point signed `/api/inspect` gate, Anchor `wink_guard` & `wink_escrow` programs. |
| **Phase 3 — Open Registry & `$WINK` Epochs** | Research / Spec | Optimistic L2 staging zone, batched Blink Jail Merkle roots, public `/api/registry/check` wallet API, monthly `$WINK` epochs, and Soulbound Guardian Badge NFTs. |

---

## Built During This Hackathon

- Globally exclusive `ExecutionModeProvider` (`devnet` / `burner` / `paper`) defaulting to Devnet, with mode-aware balances, faucet, and signer UI.
- Strict isolation between on-chain pm-AMM swaps and Paper-only Mindshare Perps / LMSR simulations.
- Non-blocking raw transaction submission with background confirmation for pm-AMM LP deposits and claims.
- Live pool TVL presentation, uniform LVR-aware quoting, and explicit separation of modeled estimates vs. realized on-chain data.
- Isolated browser Burner keypair and discreet passphrase-gated Judge wallet for fast evaluation without auto-connect.
- Cross-engine Opportunity Radar, pre-trade Risk Copilot, Exit Plan Shock Tester, Cabal Cluster Hedge action, and tap-friendly plain-English onboarding.

---

## Local Setup & Deployment

### 1. Run Locally
```bash
npm install   # .npmrc handles peer dependency resolution automatically
npm run build
npm run start
```
Type-check anytime with `npx tsc --noEmit`.

### 2. Environment Variables
| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | **Yes** (prod) | Canonical origin baked into Blink URLs, OG cards, and receipts (e.g. `https://tspsp.vercel.app`). |
| `SOLANA_DEVNET_RPC_URL` | **Yes** (prod) | Dedicated Devnet RPC endpoint (Helius recommended) for reliable pm-AMM reads & sends. |
| `SOLANA_RPC_URL` | Optional | Mainnet RPC endpoint used for Pump.fun token enrichment. |
| `NEXT_PUBLIC_REOWN_PROJECT_ID` | Optional | Enables WalletConnect via Reown AppKit alongside Phantom & Solflare. |
| `SOLSCAN_API_KEY` | Optional | Solscan Pro v2 holder & creator enrichment. |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Optional | Enables Telegram push notifications from Smart Alerts. |
| `HELIUS_WEBHOOK_SECRET` | Optional | Authenticates incoming alpha-wallet webhook events. |

### 3. Deployment Notes
- Automated Git builds are intentionally disabled in `vercel.json` (`"git": { "deploymentEnabled": false }`). Deploy explicitly via `vercel --prod` or the Vercel dashboard **Deploy** button.
- An optional, access-token-gated **Devnet-only** judge demo wallet (`DEMO_WALLET_*` env vars) can be enabled for hackathon evaluation; never configure a mainnet-funded key.

---

<div align="center">

**Sovereign Predict** — _Trade Truth. Monetize Attention._

[tspsp.vercel.app](https://tspsp.vercel.app) · [Wink Hub Preview](https://wink-ten-sigma.vercel.app) · [Glossary](https://tspsp.vercel.app/glossary)

</div>
