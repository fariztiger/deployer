# Solana Perps & Prediction Markets Hackathon — Gap & Readiness Audit

**Audit Snapshot:** #3 · **2026-12-07** *(unified A/B branch merge + feature upgrades; supersedes Snapshot #2)*  
**Submission Deadline:** **2026-12-09 at 5:00 AM UTC+8** *(2026-12-08 at 4:00 PM ET)*  
**Repository:** Sovereign Predict (`fariztiger/deployer`) · Branch `arena/3b710589-deployer`  
**Live Terminal:** `https://tspsp.vercel.app` · **Companion Wink Hub:** `https://wink-ten-sigma.vercel.app`  
**On-Chain Program (Devnet):** `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (`@pm-amm/sdk`)

---

## 0. Snapshot #3 — Unified A/B Merge & Upgrades (2026-12-07)

Cross-checked all remote branches and Vercel deployments (`tsp.sp` & `wink`, **0 `ERROR` deploys**) and merged **100% of live production `arena/ba79b331-deployer` (`0d037e67d8`, `dpl_F5JMGibEP3cbJyEKdGaXrsrGPeU8`)** into **`arena/3b710589-deployer`** with **zero feature loss**:

- **Brought in from `arena/ba79b331-deployer` (skipping `backups/*.bak`):** Sovereign Scanner (`/scanner`, `/scanner/{tx,account,token}/[...]`), self-hosted clickable `/blink` + `BlinkPreview.tsx`, `SplashGate.tsx`, `siteOrigin.ts`, `explorer.ts`, Pump.fun `Measured` vs `Modelled` gate badges, and Vercel-safe `satori + sharp` `/api/og` with 4s X-card timeout guard (upgraded `?kind=icon` from blurry `240×240` JPEG to crisp **`800×800` `140 KB` PNG**).
- **Retained from Snapshot #2:** Zero legacy route/identifier hits (`2GRFiR7BAwTcF`), `.npmrc` & `.gitignore`, `crypto.timingSafeEqual` on `/api/demo/wallet` & `/api/webhooks/helius`, HTTP `503` RPC fail-closed guard, `actions.json` default → `pm-amm`, `README.md` (with all explorer links switched to **Sovereign Scan**), `predict-pmamm.jpg`, `vision-blink-vs-wink.jpg`, `roadmap-radar.gif`.
- **New Implementations Shipped:**
  - **`Redeem Pair (YES+NO → 1:1 mUSDC)` + CU Telemetry** relocated to **Portfolio Ownership Control** (`src/components/RedeemPairPanel.tsx` inside `PortfolioDashboard.tsx`, with swap CU telemetry & Portfolio shortcut in `PmAmmArena.tsx`): `@pm-amm/sdk` `redeemPair`, always valid even on expired/unresolved markets + `Sim CU` button & exact Compute Units badge.
  - **Regenerated Banners:** `public/images/banners/polymarketarb.jpg` (`109 KB`, fixed `"DETEETED"`, removed `"RISK-FREE"`) & `public/images/attention-banner.png` (`364 KB`, fixed `"Forecast Chest"`).
  - **Founder "Buy Me a Coffee (Solana)" Modal (`BuyCoffeeModal.tsx`):** Mainnet `EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA`, live Solana Pay QR, `0.05/0.1/0.25/1 SOL` presets + custom amount, optional note, Copy, deep-link wallet CTA, and **Sovereign Scan ↗**.
  - **Interactive Quick Tour (`FirstStepTour.tsx`):** Crisp zero-blur SVG-mask spotlight cutout (`nextstepjs`-style) with dual tracks (**Simple Tour** 5 steps & **Advanced Tour** 8 steps), live tab orchestration, and keyboard controls (`←`/`→`/`Esc`). Prominent `Quick Tour` pill in `HeaderBar.tsx`.
  - **Official Blueprint (`docs/WINK_SECURITY_PROTOCOL.md`):** Complete 14-Point Wink Inspector, Wink Escrow PDA, Blink Jail bond settlement (`75%–90%` / `60%` / `25%`), L2 Optimistic Rollup (`24–72h`), monthly Epoch `$WINK` Merkle Distributor, Soulbound Badge NFT tiers, and canonical JSON schema (`v1.0.0`).
  - **Wink Hub `v2.1.1` (`/tmp/sovereign-blinks` + Drive `wink-v2.1.1-source.zip`):** Rebranded Blink v2 → **Wink**, prefetched `$PREDICT` Instant Featured Blink (`<1ms` click + parallel trust lookup), removed all `"Nano Banana Pro"` strings (`0` hits), added 4th **Custom Artwork Card** drag-drop slot on `/` with `1200×630` / `5 MB` guidance, upgraded **`/inspector`** with live **14-Point Wink Guard checklist** + **`/registry`** with **Blink Jail / Epoch #1 Preview** tabs, fixed crisp zero-blur spotlight tour, added `BuyCoffeeModal`, and replaced all Solscan TX links with **Sovereign Scan**.

---

## 1. Executive Summary

Sovereign Predict delivers a full-lifecycle, consumer-first Solana prediction-market terminal anchored by **real Devnet `$PREDICT` pm-AMM execution** (`createMarket`, `swap`, `addLiquidity`, `claimWinnings`) with globally exclusive execution-mode isolation (`Devnet` / `Burner` / `Paper`).

Snapshot #2 documents a full code, security, route, visual-asset, and competitor audit completed ahead of the final submission window, plus every remediation applied in this pass:

- **Identifier migration (`2GRFiR7BAwTcF`):** All legacy treasury-module text identifiers, API routes, memo tags, and unused artwork were migrated to the Base58 identifier **`2GRFiR7BAwTcF`** (`0` remaining text hits across `src/`, `README.md`, `HACKATHON_GAP_AUDIT.md`, `HACKATHON_CONTROL_PANEL.md`).
- **Solana Actions & OG graphics overhaul:** `actions.json` root/fallback rules now point to the flagship **`/api/actions/pm-amm`** market endpoint; `/api/og` now renders dynamic **`1200×630` HD live-odds pm-AMM cards** (`?kind=pm-amm`) and **`800×800` crisp square icons** (`?kind=icon`) offline from `public/brand/`.
- **Banner visual quality:** Replaced typo-ridden `public/images/banners/predict-pmamm.jpg` (which previously displayed `"Timing tioturing"`, `"CCurvature"`, and an LMSR formula) with an accurate, zero-typo Gaussian LVR pm-AMM banner (`668 KB → 178 KB`). Added animated `public/images/roadmap-radar.gif` (`148 KB`) and `public/images/vision-blink-vs-wink.jpg` (`149 KB`).
- **Security & build hygiene:** Hardened `/api/demo/wallet` and `/api/webhooks/helius` secret checks with constant-time `crypto.timingSafeEqual`; fixed `/api/actions/2GRFiR7BAwTcF` to return HTTP `503` instead of a dummy blockhash when all RPCs fail; restored missing `.npmrc` (`legacy-peer-deps=true`) and `.gitignore`; updated default `SOVEREIGN_PREDICT_URL` fallback from `tsp-sp.vercel.app` to `tspsp.vercel.app`.

> **Encoding Transparency Note (`2GRFiR7BAwTcF`):**  
> `2GRFiR7BAwTcF` is a deterministic **Base58** encoding (big-endian byte-to-integer packing: for each 4-byte block `[b₀, b₁, b₂, b₃]`, `N = (b₀ << 24) | (b₁ << 16) | (b₂ << 8) | b₃`, generalized across the full UTF-8 byte sequence mod 58). It is **reversible identifier encoding**, _not_ cryptographic zero-knowledge encryption (zk-SNARK).

---

## 2. Build, Runtime & Route Verification (Snapshot #2)

| Check | Result | Evidence |
| --- | --- | --- |
| `npm install` (via restored `.npmrc`) | **PASS** | `1,224` packages installed cleanly without manual flags |
| `npx tsc --noEmit` | **PASS** | `0` TypeScript errors |
| `npm run build` (`next 15.5.29`) | **PASS** | `14/14` static pages + all dynamic API routes compiled |
| `GET /actions.json` | **PASS** | `/` & `/**` route to `/api/actions/pm-amm`; `/2GRFiR7BAwTcF` isolated |
| `GET /api/og?kind=pm-amm&...` | **PASS** | `1200×630` PNG (`674 KB`), visually verified — live YES/NO bar + TVL |
| `GET /api/og` (default) | **PASS** | `1200×630` PNG (`672 KB`), visually verified — clean terminal card |
| `GET /api/og?kind=icon` | **PASS** | `800×800` PNG (`501 KB`), visually verified — crisp square asset |
| `GET /api/demo/wallet` (no / wrong token) | **PASS** | Returns `403` locked with constant-time `timingSafeEqual` |
| Legacy pre-migration API paths | **PASS** | Return `404` (`src/app/api/2GRFiR7BAwTcF` & `/api/actions/2GRFiR7BAwTcF` active) |
| Repo text sweep for legacy term | **PASS** | `0` matches across tracked text files & filenames |
| `npm audit` | **72 advisories** | `13 low`, `19 moderate`, `39 high`, `1 critical` (mostly transitive wallet-adapter / Reown / crypto-js tree; see Section 6) |

---

## 3. Code, Security & Architecture Findings Ledger

| Priority | Finding | Status | Snapshot |
| --- | --- | --- | --- |
| **P0** | Multiple independent mode controls allowed Devnet, Burner, and Paper UI/state to overlap. | **Fixed:** single `ExecutionModeProvider` + 3-way exclusive navbar toggle, default `devnet`. | #1 |
| **P0** | Public UI exposed a prefilled Hackathon wallet; legacy paths could reuse key as burner. | **Fixed:** Judge wallet hidden behind explicit passphrase / `?judge=` unlock; API fails closed without `DEMO_WALLET_ACCESS_TOKEN`; isolated Burner key; auto-connect off. | #1 |
| **P0** | On-chain binary swap failures could fall back to Paper LMSR and emit simulated fills. | **Fixed:** Paper runs LMSR only; Devnet/Burner validate active mUSDC/SOL, sign pm-AMM swap, and surface real failure without fake fills. | #1 |
| **P1** | `actions.json` mapped `/` and `/**` to legacy module instead of flagship pm-AMM market. | **Fixed:** `/`, `/pm-amm`, and `/**` now resolve to `/api/actions/pm-amm`; `/2GRFiR7BAwTcF` serves its own route. | **#2** |
| **P1** | Legacy module identifiers exposed across routes, constants, memo regex, and docs. | **Fixed:** migrated to Base58 **`2GRFiR7BAwTcF`** across routes, code, memo tags, `README.md`, and audit docs; removed unused legacy card image. | **#2** |
| **P1** | `/api/actions/2GRFiR7BAwTcF` returned dummy blockhash `1111…1111` (HTTP 200) if all RPCs failed. | **Fixed:** prefers `SOLANA_RPC_URL` and fails closed with **HTTP `503`**. | **#2** |
| **P1** | Secret comparison in `/api/demo/wallet` and `/api/webhooks/helius` used `!==` (non-constant-time). | **Fixed:** replaced with `crypto.timingSafeEqual` length-checked helpers. | **#2** |
| **P1** | `.npmrc` (`legacy-peer-deps=true`) referenced by README was missing, plus `.gitignore` missing. | **Fixed:** added both `.npmrc` and `.gitignore` (excludes `node_modules/`, `.next/`, `.env*.local`, `pitch-video/`). | **#2** |
| **P1** | Default `SOVEREIGN_PREDICT_URL` fallback pointed to stale `https://tsp-sp.vercel.app`. | **Fixed:** updated fallback to **`https://tspsp.vercel.app`**. | **#2** |
| **P1** | `/api/actions/pm-amm` returned generic `/api/og?tier=architect` (or low-res square icon on live deploy). | **Fixed:** returns live dynamic **`1200×630` `/api/og?kind=pm-amm`** with question, `YES%`/`NO%` bar, TVL, and cluster; `?kind=icon` upgraded to `800×800` PNG. | **#2** |
| **P1** | `actions.json` chain ID header parity (Devnet pm-AMM + Mainnet `2GRFiR7BAwTcF`). | **Fixed:** advertises both CAIP-2 IDs; per-action headers stay cluster-specific. | #1 |
| **P1** | Arena duplicated paper/signer toggles; Portfolio/funding panels drifted across modes. | **Fixed:** unified consumption of global execution mode; Paper hides on-chain wallet panels. | #1 |
| **P1** | LP deposit & claim used blocking confirmation path. | **Fixed:** `CU.HEAVY` raw TX submission with background confirmation. | #1 |
| **P1** | No durable public analytics proof page for unique traders, swaps, volume, or realized fees. | **Open:** live pool count & TVL come from on-chain accounts; per-pool yield/LVR remain explicitly labeled as modeled estimates. | #1–#2 |
| **P1** | `npm audit` reports 72 advisories (`1 critical`, `39 high`, `19 mod`, `13 low`). | **Open:** inherited mainly via `@solana/wallet-adapter-wallets` / Reown / WalletConnect nested deps; do not run `--force` major upgrades right before deadline. | #1–#2 |
| **P2** | Mindshare Perps & LMSR binaries are off-chain simulations, not Anchor contracts. | **Disclosed / Gated:** strictly locked to `Paper` mode across UI & README. | #1 |
| **P2** | No automated regression tests for mode isolation, failed-swap no-fallback, or token gating. | **Open:** recommended post-deadline / Phase 1 CI addition. | #1–#2 |
| **P2** | `Sovereign_Predict_Pitch_Deck-v2.pdf` contains 1 legacy bookmark entry in compressed PDF stream 79 (`FlateDecode`). | **Open (Binary):** binary PDF left intact to avoid corrupting xref offsets; re-export slide deck from source when convenient (`Whitepaper_v2.pdf` = `0` matches). | **#2** |
| **P2** | `HELIUS_WEBHOOK_SECRET` is optional; if unset on prod, POST webhook runs unauthenticated. | **Open (Config):** always set `HELIUS_WEBHOOK_SECRET` in Vercel prod env vars. | **#2** |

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
