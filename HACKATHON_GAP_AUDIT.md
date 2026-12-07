# Solana Perps & Prediction Markets Hackathon — Gap & Readiness Audit

**Audit Snapshot:** #4 · **2026-12-07** *(full 7-finding security hardening + unused legacy module removal; supersedes Snapshot #3)*  
**Submission Deadline:** **2026-12-09 at 5:00 AM UTC+8** *(2026-12-08 at 4:00 PM ET)*  
**Repository:** Sovereign Predict (`fariztiger/deployer`) · Branch `arena/3b710589-deployer`  
**Live Terminal:** `https://tspsp.vercel.app` · **Companion Wink Hub:** `https://wink-ten-sigma.vercel.app`  
**On-Chain Program (Devnet):** `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (`@pm-amm/sdk`)

---

## 0. Snapshot #4 — Security Hardening & Legacy Removal (2026-12-07)

Full details in **[`docs/SECURITY_SNAPSHOT.md`](./docs/SECURITY_SNAPSHOT.md)**. All 7 findings from the preliminary static review of baseline `main` (`04c7f120c4`) have been resolved:

1. **Removed unused legacy treasury status & mainnet fundraising Blink routes completely** (eliminates `rpcUsed` private RPC URL exposure and `"SOL Rev Share"` copy; `/actions.json` is now **Devnet pm-AMM only**). **Operator action post-deploy:** rotate `SOLANA_RPC_URL` & `SOLANA_DEVNET_RPC_URL` keys in Vercel.
2. **Hardened `/api/demo/wallet` & `src/lib/demoWallet.ts`:** `GET` always `403`; `POST` verifies `x-demo-token` header with `crypto.timingSafeEqual`, fails closed when unset, `5` req/`15 min` rate limit (`429`), strips deprecated `?judge=` URL params, redacted historical note in `HACKATHON_CONTROL_PANEL.md`.
3. **Hardened `/api/rpc` & `/api/alerts/notify`:** sequential failover (stops racing all upstream RPCs concurrently), batch cap `10`, `64 KB` body cap, `120 req/min` rate limit; live Telegram dispatch gated behind `ALERTS_API_SECRET` (`503`/`401`).
4. **Webhooks fail closed:** `/api/webhooks/alpha` and `/api/webhooks/helius` return `503` when `HELIUS_WEBHOOK_SECRET` is absent and `401` on mismatch (`timingSafeEqual`), with `256 KB` cap, `25` tx ceiling, and signature deduplication.
5. **Fail-closed explicit `?market=` in `/api/actions/pm-amm`:** rejects invalid (`400`), missing (`404`), or RPC error (`503`) instead of silently substituting another market.
6. **Transparent `/api/og-pass`:** parses top-level + `innerInstructions` `system.transfer` `source`, returns `503` (`unavailable: true`) on RPC failure, includes `incomplete` / `scannedSignatures` flags.
7. **Canonical domain cleanup:** updated all legacy `-iota` / `tsp-sp` preview hosts in docs & adapters to **`https://tspsp.vercel.app`**.

### Snapshot #3 — Unified A/B Merge & Upgrades (2026-12-07)

Cross-checked all remote branches and Vercel deployments (`tsp.sp` & `wink`, **0 `ERROR` deploys**) and merged **100% of live production `arena/ba79b331-deployer` (`0d037e67d8`, `dpl_F5JMGibEP3cbJyEKdGaXrsrGPeU8`)** into **`arena/3b710589-deployer`** with **zero feature loss**:

- **Brought in from `arena/ba79b331-deployer` (skipping `backups/*.bak`):** Sovereign Scanner (`/scanner`, `/scanner/{tx,account,token}/[...]`), self-hosted clickable `/blink` + `BlinkPreview.tsx`, `SplashGate.tsx`, `siteOrigin.ts`, `explorer.ts`, Pump.fun `Measured` vs `Modelled` gate badges, and Vercel-safe `satori + sharp` `/api/og` with 4s X-card timeout guard (upgraded `?kind=icon` from blurry `240×240` JPEG to crisp **`800×800` `140 KB` PNG**).
- **Retained from Snapshot #2:** `.npmrc` & `.gitignore`, `crypto.timingSafeEqual`, `actions.json` default → `pm-amm`, `README.md` (with all explorer links switched to **Sovereign Scan**), `predict-pmamm.jpg`, `vision-blink-vs-wink.jpg`, `roadmap-radar.gif`.
- **New Implementations Shipped:**
  - **`Redeem Pair (YES+NO → 1:1 mUSDC)` + CU Telemetry** relocated to **Portfolio Ownership Control** (`src/components/RedeemPairPanel.tsx` inside `PortfolioDashboard.tsx`, with swap CU telemetry & Portfolio shortcut in `PmAmmArena.tsx`): `@pm-amm/sdk` `redeemPair`, always valid even on expired/unresolved markets + `Sim CU` button & exact Compute Units badge.
  - **Regenerated Banners:** `public/images/banners/polymarketarb.jpg` (`109 KB`, fixed `"DETEETED"`, removed `"RISK-FREE"`) & `public/images/attention-banner.png` (`364 KB`, fixed `"Forecast Chest"`).
  - **Founder "Buy Me a Coffee (Solana)" Modal (`BuyCoffeeModal.tsx`):** Voluntary personal tip jar (`EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA`), live Solana Pay QR, `0.05/0.1/0.25/1 SOL` presets + custom amount, optional note, Copy, deep-link wallet CTA, and **Sovereign Scan ↗**.
  - **Interactive Quick Tour (`FirstStepTour.tsx`):** Crisp zero-blur SVG-mask spotlight cutout (`nextstepjs`-style) with dual tracks (**Simple Tour** 5 steps & **Advanced Tour** 8 steps), live tab orchestration, and keyboard controls (`←`/`→`/`Esc`). Prominent `Quick Tour` pill in `HeaderBar.tsx`.
  - **Official Blueprint (`docs/WINK_SECURITY_PROTOCOL.md`):** Complete 14-Point Wink Inspector, Wink Escrow PDA, Blink Jail bond settlement (`75%–90%` / `60%` / `25%`), L2 Optimistic Rollup (`24–72h`), monthly Epoch `$WINK` Merkle Distributor, Soulbound Badge NFT tiers, and canonical JSON schema (`v1.0.0`).
  - **Wink Hub `v2.1.2` (`/tmp/sovereign-blinks` + Drive `wink-v2.1.2-source.zip`):** Rebranded Blink v2 → **Wink**, prefetched `$PREDICT` Instant Featured Blink (`<1ms` click + parallel trust lookup), removed deleted legacy fundraising preset & all `"Nano Banana Pro"` strings (`0` hits), added **Custom Artwork Card** drag-drop slot on `/` with `1200×630` / `5 MB` guidance, upgraded **`/inspector`** with live **14-Point Wink Guard checklist** + **`/registry`** with **Blink Jail / Epoch #1 Preview** tabs, fixed crisp zero-blur spotlight tour, added `BuyCoffeeModal`, and replaced all Solscan TX links with **Sovereign Scan**.

---

## 1. Executive Summary

Sovereign Predict delivers a full-lifecycle, consumer-first Solana prediction-market terminal anchored by **real Devnet `$PREDICT` pm-AMM execution** (`createMarket`, `swap`, `addLiquidity`, `claimWinnings`) with globally exclusive execution-mode isolation (`Devnet` / `Burner` / `Paper`).

Snapshot #2 documents a full code, security, route, visual-asset, and competitor audit completed ahead of the final submission window, plus every remediation applied in this pass:

- **Unused legacy fundraising module removed:** Deleted legacy mainnet fundraising API routes, status endpoint (`rpcUsed`), constants, and `/actions.json` rule (`0` remaining hits across `src/` & tracked docs).
- **Solana Actions & OG graphics overhaul:** `actions.json` root/fallback rules point exclusively to the flagship Devnet **`/api/actions/pm-amm`** market endpoint; `/api/og` renders dynamic **`1200×630` HD live-odds pm-AMM cards** (`?kind=pm-amm`) and **`800×800` crisp square icons** (`?kind=icon`) via `satori + sharp`.
- **Banner visual quality:** Replaced typo-ridden `public/images/banners/predict-pmamm.jpg` with an accurate, zero-typo Gaussian LVR pm-AMM banner (`668 KB → 178 KB`). Added animated `public/images/roadmap-radar.gif` (`148 KB`) and `public/images/vision-blink-vs-wink.jpg` (`149 KB`).
- **Security & build hygiene:** Full 7-finding hardening (`docs/SECURITY_SNAPSHOT.md`), shared `src/lib/security.ts`, constant-time `crypto.timingSafeEqual`, fail-closed webhooks & explicit `?market=`, ordered RPC failover, rate limits, `.npmrc`, `.gitignore`, canonical **`https://tspsp.vercel.app`**.

---

## 2. Build, Runtime & Route Verification (Snapshot #2)

| Check | Result | Evidence |
| --- | --- | --- |
| `npm install` (via restored `.npmrc`) | **PASS** | `1,224` packages installed cleanly without manual flags |
| `npx tsc --noEmit` | **PASS** | `0` TypeScript errors |
| `npm run build` (`next 15.5.29`) | **PASS** | `14/14` static pages + all dynamic API routes compiled |
| `GET /actions.json` | **PASS** | Devnet pm-AMM only (`solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1`) |
| `GET /api/og?kind=pm-amm&...` | **PASS** | `1200×630` PNG (`satori + sharp`, 4s RPC timeout guard) |
| `GET /api/og` (default) | **PASS** | `1200×630` PNG (`satori + sharp`) |
| `GET /api/og?kind=icon` | **PASS** | `800×800` PNG crisp square asset |
| `GET /api/demo/wallet` | **PASS** | Always `403` (`POST` header-only, `timingSafeEqual`, rate-limited) |
| `POST /api/webhooks/{alpha,helius}` (no secret) | **PASS** | Fail-closed **`503`** |
| `GET /api/actions/pm-amm?market=invalid` | **PASS** | Fail-closed **`400`** (never swaps to another market) |
| Deleted legacy API paths | **PASS** | Return **`404`** |
| Repo text sweep for legacy term | **PASS** | `0` matches across tracked text files & filenames |
| `npm audit` | **72 advisories** | `13 low`, `19 moderate`, `39 high`, `1 critical` (mostly transitive wallet-adapter / Reown / crypto-js tree; see Section 6) |

---

## 3. Code, Security & Architecture Findings Ledger

| Priority | Finding | Status | Snapshot |
| --- | --- | --- | --- |
| **P0** | Multiple independent mode controls allowed Devnet, Burner, and Paper UI/state to overlap. | **Fixed:** single `ExecutionModeProvider` + 3-way exclusive navbar toggle, default `devnet`. | #1 |
| **P0** | Public UI exposed a prefilled Hackathon wallet; legacy paths could reuse key as burner. | **Fixed:** Judge wallet hidden behind explicit passphrase / `?judge=` unlock; API fails closed without `DEMO_WALLET_ACCESS_TOKEN`; isolated Burner key; auto-connect off. | #1 |
| **P0** | On-chain binary swap failures could fall back to Paper LMSR and emit simulated fills. | **Fixed:** Paper runs LMSR only; Devnet/Burner validate active mUSDC/SOL, sign pm-AMM swap, and surface real failure without fake fills. | #1 |
| **P0** | Legacy public status endpoint echoed raw `rpcUsed` URL (potential RPC API key exposure). | **Fixed:** unused route deleted completely (`0` `rpcUsed` hits); rotate `SOLANA_RPC_URL` / `SOLANA_DEVNET_RPC_URL` keys post-deploy. | **#4** |
| **P1** | `actions.json` mapped `/` and `/**` to legacy module instead of flagship pm-AMM market. | **Fixed:** `/`, `/pm-amm`, and `/**` resolve exclusively to Devnet `/api/actions/pm-amm`. | #2 / **#4** |
| **P1** | Unused legacy mainnet fundraising Blink & `"SOL Rev Share"` copy exposed alongside Devnet demo. | **Fixed:** completely deleted from API routes, constants, `/actions.json`, and docs. | **#4** |
| **P1** | `/api/rpc` raced all upstream providers concurrently (`Promise.any`, batch 25); `/api/alerts/notify` unauthenticated. | **Fixed:** sequential ordered failover, batch ≤ `10`, `64 KB` cap, `120 req/min`; live Telegram dispatch gated by `ALERTS_API_SECRET`. | **#4** |
| **P1** | `/api/actions/pm-amm` silently fell back to highest-TVL market when explicit `?market=` failed. | **Fixed:** fails closed (`400`/`404`/`503`) whenever `?market=` is specified. | **#4** |
| **P1** | `/api/og-pass` ignored inner instructions & masked RPC errors as `tier: NONE`. | **Fixed:** parses inner instructions, returns `503` on RPC failure, adds `incomplete` / `scannedSignatures` flags. | **#4** |
| **P1** | Secret comparison in `/api/demo/wallet` and webhooks used `!==` (non-constant-time). | **Fixed:** centralized `safeSecretEqual()` (`crypto.timingSafeEqual`) in `src/lib/security.ts`. | #2 / **#4** |
| **P1** | `.npmrc` (`legacy-peer-deps=true`) referenced by README was missing, plus `.gitignore` missing. | **Fixed:** added both `.npmrc` and `.gitignore` (excludes `node_modules/`, `.next/`, `.env*.local`, `pitch-video/`). | #2 |
| **P1** | Default `SOVEREIGN_PREDICT_URL` fallback & docs pointed to stale legacy preview hosts. | **Fixed:** unified to canonical **`https://tspsp.vercel.app`**. | #2 / **#4** |
| **P1** | `/api/actions/pm-amm` returned generic `/api/og?tier=architect` (or low-res square icon on live deploy). | **Fixed:** returns live dynamic **`1200×630` `/api/og?kind=pm-amm`** with question, `YES%`/`NO%` bar, TVL, and cluster; `?kind=icon` upgraded to `800×800` PNG. | #2 / #3 |
| **P1** | `actions.json` chain ID header advertised both networks while hackathon demo is Devnet-first. | **Fixed:** advertises Devnet CAIP-2 (`solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1`) only. | **#4** |
| **P1** | Arena duplicated paper/signer toggles; Portfolio/funding panels drifted across modes. | **Fixed:** unified consumption of global execution mode; Paper hides on-chain wallet panels. | #1 |
| **P1** | LP deposit & claim used blocking confirmation path. | **Fixed:** `CU.HEAVY` raw TX submission with background confirmation. | #1 |
| **P1** | No durable public analytics proof page for unique traders, swaps, volume, or realized fees. | **Open:** live pool count & TVL come from on-chain accounts; per-pool yield/LVR remain explicitly labeled as modeled estimates. | #1–#2 |
| **P1** | `npm audit` reports 72 advisories (`1 critical`, `39 high`, `19 mod`, `13 low`). | **Open:** inherited mainly via `@solana/wallet-adapter-wallets` / Reown / WalletConnect nested deps; do not run `--force` major upgrades right before deadline. | #1–#2 |
| **P2** | Mindshare Perps & LMSR binaries are off-chain simulations, not Anchor contracts. | **Disclosed / Gated:** strictly locked to `Paper` mode across UI & README. | #1 |
| **P2** | No automated regression tests for mode isolation, failed-swap no-fallback, or token gating. | **Open:** recommended post-deadline / Phase 1 CI addition. | #1–#2 |
| **P2** | `Sovereign_Predict_Pitch_Deck-v2.pdf` contains 1 legacy bookmark entry in compressed PDF stream 79 (`FlateDecode`). | **Open (Binary):** binary PDF left intact to avoid corrupting xref offsets; re-export slide deck from source when convenient (`Whitepaper_v2.pdf` = `0` matches). | **#2** |
| **P2** | `HELIUS_WEBHOOK_SECRET` previously allowed unauthenticated POST when unset. | **Fixed:** both `/api/webhooks/alpha` and `/api/webhooks/helius` now **fail closed (`503`)** when unset, and return `401` on mismatch. | **#4** |

---

## 4. Visual & Graphic Asset Audit (`public/images/` & `public/brand/`)

| Asset | Dimensions / Size | Audit Result | Action Taken |
| --- | --- | --- | --- |
| `public/images/readme-hero-banner.png` | `1344×756` · `604 KB` | Crisp, zero typos *(note: JPEG payload with `.png` ext)* | **Kept** — README hero |
| `public/images/banners/predict-pmamm.jpg` | `1344×756` · `178 KB` *(was `668 KB`)* | Previously had `"Timing tioturing"`, `"CCurvature"`, wrong LMSR formula | **Replaced** — zero-typo Gaussian LVR banner (`−73%` size) |
| `public/images/roadmap-radar.gif` | `1040×540` · `148 KB` *(18 frames)* | Animated sweep radar + highway road + live beeping Blink/Wink node | **Created** — README roadmap |
| `public/images/vision-blink-vs-wink.jpg` | `1376×768` · `149 KB` | Glassmorphism split visual (two eyes vs winking eye + signal beam) | **Created** — README vision |
| `public/brand/blink-bg-1200x630.png` | `1200×630` · `401 KB` | Unpacked from `sovereign-blink-pack.zip` for Satori `/api/og` | **Extracted & wired** |
| `public/brand/blink-icon-800.png` | `800×800` · `490 KB` | Unpacked HD square icon for `/api/og?kind=icon` | **Extracted & wired** |
| Legacy `public/images/*-card.png` | `1344×756` · `1.0 MB` | Unused in `src/`; baked legacy wording inside pixels | **Deleted** |
| `public/images/banners/binarymarket.jpg` | `1344×756` · `640 KB` | Sharp, zero spelling errors | **Kept** |
| `public/images/banners/smartmoney.jpg` | `1344×756` · `615 KB` | Sharp *(minor nit: bottom-right badge reads `#1, #2, #2`)* | **Kept** *(low priority)* |
| `public/images/banners/pumpfun.jpg` | `1344×756` · `677 KB` | Sharp *(minor nit: `"Isolated Analysis"` repeated once)* | **Kept** *(low priority)* |
| `public/images/banners/polymarketarb.jpg` | `1344×756` · `694 KB` | Sharp *(minor nit: `"DETEETED"` + `"RISK-FREE"` copy)* | **Flagged** for optional regenerate |
| `public/images/attention-banner.png` | `1344×756` · `1.1 MB` | Minor typo `"Forecast Chest"` in left card | **Flagged** *(excluded from README)* |
| `public/images/logo-icon.png` | `1024×1024` · `55 KB` | JPEG payload stored with `.png` extension | **Flagged** *(works in browsers)* |

---

## 5. Competitive Benchmark & Differentiation

### vs. **PairExit** (`https://pairexit.vercel.app/`)
- **What they do:** Targets the exact same pm-AMM program (`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`) to solve **expired, unresolved markets** where `swap` reverts with `MarketExpired` — pairing a YES holder and NO holder via an escrow PDA that CPI-calls `pm-AMM::redeem_pair` (`1 YES + 1 NO → 1 collateral`). Clean, narrow UI displaying CU telemetry (`InitOffer: 4,441 CU`, `FillOffer CPI: 23,862 CU`, `CancelOffer: 2,507 CU`) verified on a **local LiteSVM PoC**.
- **Where Sovereign Predict wins today:**
  1. **Live Solana Devnet execution** (real wallet/burner signing + verifiable Solscan TX receipts, not only a local simulator log).
  2. **End-to-end active-market terminal:** Discovery feeds (`DexScreener`, `PumpPortal WS`, `Polymarket Gamma`, `RugCheck`), Cabal cluster hedging, Risk Copilot, Exit Engine (`Shock Test`), full pm-AMM pool creation / swaps / LP / claims, AND spec-compliant Solana Action Blinks.
  3. **Composable synergy (optional upgrade):** `@pm-amm/sdk` already exposes `client.ix.redeemPair({ signer, market, amount })` and `withdrawLiquidity` inside `node_modules/@pm-amm/sdk`. Adding a **1-click self-pair `Redeem Pair (YES+NO → mUSDC)`** action inside `PmAmmArena.tsx` for expired markets plus displaying exact **CU cost** on the TX receipt directly matches PairExit’s sharp low-level polish!

### vs. **OmniBlink** (`https://omniblink-fariztigers-projects.vercel.app/#grants`)
- **Status:** Deployment is behind **Vercel SSO authentication** (`Protected Deployment — Vercel`), so automated inspection could not read page content. Manual review recommended if publicly shared before judging.

---

## 6. Recommended Next Polish Items (Before Dec 9, 5:00 AM)

1. **Optional high-impact pm-AMM feature:** Wire `redeemPair` (for expired/hedged YES+NO holders) + show exact **Compute Units (CU)** from `simulateTransaction` in `PmAmmArena.tsx` receipt toast.
2. **Optional banner polish:** Regenerate `polymarketarb.jpg` (fix `"DETEETED"` & remove `"RISK-FREE"` wording) and `attention-banner.png` (fix `"Forecast Chest"`).
3. **Sync live production deploys:** Note that `vercel.json` disables Git auto-deploys (`deploymentEnabled: false`). Deploy `tspsp` explicitly only after verifying no newer out-of-band commits exist on the live Vercel project, and push the fixed `BlinkCard.tsx` (`aspect-[1200/630]` zero-crop) to `wink-ten-sigma.vercel.app`.
4. **Re-export Pitch Deck PDF** when convenient to clear the single outline bookmark string in stream 79.
5. **Traction proof:** Collect and link 3–5 real Solscan Devnet TX signatures (market creation, YES swap, NO swap, LP deposit, claim) directly inside the hackathon submission form.
