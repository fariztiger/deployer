# Sovereign Predict — Hackathon Pitch & Judge Q&A Dialogue Script

> **Event:** Solana Perps & Prediction Markets Hackathon  
> **Submission Deadline:** Dec 9, 2026 · 5:00 AM UTC+8  
> **Live App:** `https://tspsp.vercel.app` · **Self-Hosted Blink:** `https://tspsp.vercel.app/blink` · **In-App Explorer:** `https://tspsp.vercel.app/scanner`  
> **On-Chain pm-AMM Program (Devnet):** `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`  
> **Founder Appreciation (Mainnet):** `EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA`
>
> 💡 **Pro Tip:** Press **`Ctrl + Shift + P`** inside Sovereign Predict (or click the **Script** icon in the top bar) to float this exact script inside the built-in **Teleprompter Mode** — complete with auto-scroll, speed slider, font sizing, glass opacity, and `.txt/.md` upload!

---

## 1. 60-Second Elevator Pitch (Strict Timer)

> **[0:00 — Hook]**  
> "Hi judges — I'm Fariz, presenting **Sovereign Predict**: a Solana-native dual-engine prediction and signal terminal built for real on-chain execution and zero blind bets."

> **[0:10 — The Problem]**  
> "Prediction markets fail in two places today: traders enter pools blind without on-chain risk screening, and naive AMMs bleed LPs through Loss-Versus-Rebalancing (LVR) as markets approach expiry — plus third-party viewers like `dial.to` can pause right in the middle of a demo."

> **[0:24 — The Solution]**  
> "We unify four things in one terminal:
> 1. A **Signal Radar** separating **measured** on-chain facts from modelled estimates,
> 2. A live **Solana Devnet pm-AMM Arena** powered by `@pm-amm/sdk` (Paradigm's Gaussian invariant), with **exact Compute Unit telemetry** and native **`Redeem Pair` (1 YES + 1 NO → 1 mUSDC)** that stays open even after market expiry,
> 3. A **self-hosted clickable `/blink` runner** (`Actions v2.2.1`) with dynamic `satori+sharp` HD OG cards, and
> 4. **Sovereign Scanner (`/scanner`)** — our zero-dependency in-app Solana explorer."

> **[0:46 — Call to Proof]**  
> "Click **Burner** in the navbar — zero extension needed — drip 1,000 Devnet mUSDC, simulate for exact CU, swap, and inspect the signature inside `/scanner` in under 10 seconds. Everything real is labelled real; everything simulated is strictly isolated in Paper mode. Thank you!"

---

## 2. 3-Minute Live Demo Script (With On-Screen Cues)

| Time | Dialogue / Talking Point | Screen Action |
| :--- | :--- | :--- |
| **0:00 – 0:25** | "Welcome to **Sovereign Predict**. Notice first our **single exclusive Mode Switcher** (`Paper` / `Burner` / `Devnet Wallet`). Every balance chip strictly isolates the active mode — we never mix virtual paper funds with real on-chain mUSDC." | Open `https://tspsp.vercel.app`, hover navbar Mode Switcher. Optionally open **FirstStep.js Guided Tour** (`Simple` / `Advanced`). |
| **0:25 – 0:55** | "In **Discover**, traders screen live Pump.fun launches through **5 Hard Gates**, Cross-Venue **Polymarket Arbitrage** spreads, and Smart Money flows. Where upstream data gives us real holder concentration, we show a **Measured** badge; otherwise we explicitly tag it as **Modelled**. Zero fake numbers." | Click **Discover** tab → scroll past Opportunity Radar & Cross-Venue Arb banner. |
| **0:55 – 1:40** | "Now let's switch to **real Solana Devnet execution**. One click on **Burner** creates an ephemeral keypair right in the browser, and **Claim 1,000 mUSDC** calls the faucet. This **pm-AMM Arena** interacts directly with program `GV1FMG...wN16y` via `@pm-amm/sdk` — implementing Paradigm's **Gaussian invariant** with time-decaying variance to protect LPs from LVR." | Switch to **Burner** → click **pm-AMM** tab → click **Claim 1,000 mUSDC**. |
| **1:40 – 2:10** | "Before signing, click **Simulate** — we surface exact **Compute Units (`CU`) consumed** directly from `simulateTransaction`. Next execute a **10 mUSDC → YES** swap on Devnet. And look right below: **`Redeem Pair (YES + NO → mUSDC)`**. Even if a market is **expired and unresolved** — where normal swaps revert with `MarketExpired` — traders can burn equal YES+NO shares at **1:1 mUSDC** anytime, plus inspect `Sim CU` first." | Click **Simulate** → show CU badge → run swap → highlight **Redeem Pair** box (`Sim CU` / `Redeem 1:1`). |
| **2:10 – 2:35** | "Click **Proof ↗** on the receipt. It opens inside **Sovereign Scan (`/scanner/tx/...`)** through our own RPC proxy — zero external redirect. And click **`/blink`** to see our self-hosted clickable Solana Action card with dynamic `satori+sharp` OG images and a 4-second X/Twitter unfurl timeout guard." | Click **Proof ↗** → show `/scanner` → open `/blink?cluster=devnet`. |
| **2:35 – 3:00** | "Looking ahead beyond the hackathon, our Future Vision is **Wink** — an upgraded Actions v2 runner, Chrome extension, and community-guarded security layer. As I like to put it: *'A blink is closing and opening both eyes (an automatic reflex), while a wink is closing and opening just one eye (on purpose to send a signal).'* 😉👁️ Thank you, judges!" | Show **README** Blink vs Wink visual + animated roadmap radar. |

---

## 3. Casual Malay Demo Cheat-Sheet (Nota Pantas Boss)

- **Pembukaan:** *"Sovereign Predict ni dual-engine prediction terminal atas Solana — asingkan jelas mode Paper (simulasi) dengan Burner/Devnet (real on-chain)."*
- **Kelebihan `pm-AMM`:** *"Guna formula Gaussian LVR daripada Paradigm (`@pm-amm/sdk`), bukan CPMM biasa. LP kurang rugi LVR bila market nak tamat tempoh."*
- **Senjata lawan PairExit:** *"Bila market expired tapi belum resolve, swap biasa kena reject `MarketExpired`. Kita dah wire native **`Redeem Pair` (YES+NO → mUSDC 1:1)** siap **Compute Units (CU) telemetry** live atas Devnet — bukan LiteSVM local sahaja."*
- **Self-hosted `/blink` & `/scanner`:** *"Tak bergantung kat `dial.to` (yang pernah pause 503) atau explorer luar. Semua proof terus buka dalam **Sovereign Scan** sendiri."*
- **Closing Quote:** *"Blink tutup dua mata (refleks automatik); Wink tutup sebelah mata (sengaja hantar isyarat selamat)."* 😉👁️

---

## 4. Tough Judge Q&A (Ready-Made Rebuttals)

### Q1: *"What is actually REAL on-chain vs simulated?"*
> **Answer:** "We keep a strict, auditable line:
> - **REAL (Solana Devnet):** `pm-AMM Arena` (live swaps, dynamic LP deposit/withdraw, permissionless market creation, `claimWinnings`, `redeemPair`), `mUSDC` Devnet faucet, `/api/actions/pm-amm` (Solana Actions `v2.2.1`), interactive `/blink` signing page, `/scanner` read-only RPC explorer (`tx`, `account`, `token`), and constant-time (`crypto.timingSafeEqual`) webhook/demo wallet auth.
> - **SIMULATED (Paper Mode):** Off-chain Binary LMSR desk, `0–100` Mindshare Attention Perps, and Paper portfolio margin — always tagged as Paper execution."

### Q2: *"How does Sovereign Predict differ from PairExit?"*
> **Answer:** "PairExit targets the same `pm-AMM` program (`GV1FMG...wN16y`) to match opposite YES/NO holders via an Offer PDA escrow in local **LiteSVM** tests (`InitOffer` 4,441 CU, `FillOffer` CPI 23,862 CU, `CancelOffer` 2,507 CU).  
> Sovereign Predict is **already live on Solana Devnet** as a full end-to-end trading terminal, **and** natively exposes `redeemPair` (1 YES + 1 NO → 1 mUSDC) plus live `simulateTransaction` CU telemetry right inside the swap panel — alongside signal screening, `/blink`, and `/scanner`."

### Q3: *"Why build your own `/scanner` and `/blink` instead of using Solscan and `dial.to`?"*
> **Answer:** "Resilience during demos and UX ownership. `dial.to` recently returned `503 DEPLOYMENT_PAUSED` on its root URL — making healthy Blinks look dead. Our `/blink` executes the exact same `GET` metadata + `POST { account }` Action spec directly in-app. Our `/scanner` queries the exact same RPC endpoints our app uses, so every `Proof ↗` link works reliably without sending users off-site."

### Q4: *"Tell us about your security hardening."*
> **Answer:** "Four concrete controls shipped:
> 1. **Constant-time secret verification** (`crypto.timingSafeEqual`) on `/api/webhooks/helius` and `/api/demo/wallet` — zero timing side-channel.
> 2. **Fail-closed RPC blockhash guard** (returns HTTP `503` instead of signing against a bogus/zero blockhash when RPC is unavailable).
> 3. **Bounded 4-second `AbortController`** on `/api/og` market fetches so slow RPC never hangs X/Twitter card unfurls.
> 4. **Honest `Measured` vs `Modelled` telemetry badges** in the Pump.fun 5-Gate screener."

### Q5: *"What is Wink and how do its anti-scam economics work?"*
> **Answer:** "**Wink** is our Future Vision (post-hackathon track): an upgraded Actions v2 hub + Chrome MV3 extension + community-guarded **Blink Jail** registry.
> - Users submit a suspicious Blink with a **SOL bond** through a **14-Point Inspector**.
> - **Confirmed malicious:** reporter receives **75%–90% bond refund** (25%–10% inspection fee scaled down by Soulbound Badge tier).
> - **Watchlist / inconclusive:** 60% refund.
> - **False / spam report:** 25% refund (**75% slashed**).
> - Disputes clear through a **24–72h Optimistic Rollup window** on **L2 staging** with **batched Merkle roots** anchored to Solana L1, settling `$WINK` rewards on a **1-epoch = 1-month** cycle."

### Q6: *"Why did you use `satori + sharp` instead of Next.js `ImageResponse` for OG images?"*
> **Answer:** "Next.js `ImageResponse` intermittently threw HTTP `500`s on Vercel's production runtime. Switching to `satori + sharp` with bundled Space Grotesk TTF fonts and crisp `800×800` PNG assets keeps `/api/og` deterministic, palette-optimized, and sharp on Retina displays."

---

## 5. Pre-Demo 30-Second Checklist

- [ ] Open `https://tspsp.vercel.app` (confirm Splash loads smoothly)
- [ ] Verify navbar shows **Tour**, **Script (`Ctrl+Shift+P`)**, **Coffee (`Mainnet`)**, **Mode Switcher**
- [ ] Switch to **Burner** → confirm Devnet SOL + drip **1,000 mUSDC**
- [ ] Open **`pm-AMM`** tab → test **Sim CU** → verify green CU pill
- [ ] Have `/blink?cluster=devnet` and `/scanner?cluster=devnet` pre-loaded in background tabs
- [ ] Press **`Ctrl + Shift + P`** to open Teleprompter if recording / presenting live!
