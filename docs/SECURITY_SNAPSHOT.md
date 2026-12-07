# Sovereign Predict — Security Snapshot & Remediation Log

> **Scope notice:** This document summarizes a preliminary static review of the **Next.js frontend and API routes** in `fariztiger/deployer` (originally conducted against baseline commit `04c7f120c4` on `main`) and records the remediations landed on branch `arena/3b710589-deployer`.  
> It is **NOT** an independent smart-contract security audit. The on-chain `$PREDICT` pm-AMM program (`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`) is an external Solana Devnet program consumed via `@pm-amm/sdk`.

**Last updated:** 2026-12-07  
**Canonical deployment URL:** `https://tspsp.vercel.app`  
**Demo environment:** **Solana Devnet** (`Paper` simulated mode, disposable local `Burner`, and `Devnet Wallet`).

---

## 1. Remediation Summary (Baseline `04c7f120c4` → Hardened Build)

| # | Original Finding | Severity | Status | Remediation Implemented |
|---|---|---|---|---|
| **1** | Public status API echoed `rpcUsed` (raw `SOLANA_RPC_URL` / `SOLANA_DEVNET_RPC_URL`), risking embedded RPC API key disclosure. | **High** | **Fixed (Code)** ⚠️ *Rotate keys* | Removed unused treasury status & mainnet fundraising Blink routes completely; `rpcUsed` no longer exists anywhere in the codebase (`0` hits). **Operator action:** rotate existing `SOLANA_RPC_URL` and `SOLANA_DEVNET_RPC_URL` keys in Vercel immediately after deploying this build. |
| **2** | Shared judge wallet endpoint accepted `?t=` query params; client parsed `?judge=` URL token (leak risk via browser history/logs). | **High** | **Fixed** | `/api/demo/wallet` now **always returns `403` on `GET`** and only verifies `POST` via `x-demo-token` header (or JSON body) with constant-time `crypto.timingSafeEqual`, fail-closed `403` when `DEMO_WALLET_ACCESS_TOKEN` is unset, `Cache-Control: no-store`, and per-IP rate limiting (`5` attempts / `15 min` → `429`). `src/lib/demoWallet.ts` strips deprecated `?judge=` query params without authenticating them. Redacted historical plaintext token note in `HACKATHON_CONTROL_PANEL.md`. Disposable local Devnet burner wallets remain the recommended default. |
| **3** | `/api/rpc` raced all upstream providers concurrently (`Promise.any`) with batch cap `25`; `/api/alerts/notify` sent Telegram alerts without auth. | **Med / High** | **Fixed** | `/api/rpc` switched to **ordered sequential failover**, batch size capped at **`10`**, body size capped at **`64 KB`** (`413`), and per-IP rate limiting (`120 req/min` → `429`). `/api/alerts/notify` renders safe `local_preview` when Telegram credentials are unset, and **fails closed (`503` if `ALERTS_API_SECRET` unset, `401` on mismatch via `timingSafeEqual`)** whenever live Telegram dispatch is enabled, plus `15 req/min` rate limit, `16 KB` body cap, and Markdown escaping. |
| **4** | `/api/webhooks/alpha` and `/api/webhooks/helius` failed open when `HELIUS_WEBHOOK_SECRET` was missing. | **Medium** | **Fixed** | Both routes now **fail closed with HTTP `503`** if `HELIUS_WEBHOOK_SECRET` is absent and **`401`** on mismatch (`crypto.timingSafeEqual`). Added `256 KB` payload caps, `25` tx/request ceiling, bounded signature deduplication, and HTML/Markdown escaping. Responses explicitly mark webhook events as advisory telemetry only. |
| **5** | `/api/actions/pm-amm` silently fell back to the highest-TVL active market when an explicit `?market=` was invalid or RPC failed. | **Medium** | **Fixed** | `resolveTargetMarket()` now **fails closed** whenever `?market=` is explicitly provided: invalid address → **`400`**, missing account → **`404`**, RPC failure → **`503`**. Auto-selection only runs when `?market=` is omitted. POST responses include exact market pubkey prefix, question, side, input amount, and slippage `minOutput`. |
| **6** | `/api/og-pass` scanned only top-level instructions over 40 signatures and masked RPC failures as `tier: NONE`. | **Medium** | **Fixed** | `/api/og-pass` now parses both top-level and `meta.innerInstructions` for verified `system.transfer` `source === owner && destination === treasury`, returns **`HTTP 503` (`unavailable: true`)** on RPC failure instead of faking `0`, and returns `incomplete`, `scannedSignatures`, and `scanLimit` flags transparently. |
| **7** | Mainnet fundraising Blink was mixed alongside a Devnet-first hackathon demo and contained legacy `"SOL Rev Share"` wording. | **Medium** | **Fixed** | Removed the unused mainnet fundraising API routes, constants, and `/actions.json` mapping. `/actions.json` now advertises **Devnet-only** `pm-amm` rules (`solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1`). Note: the optional **Buy Me a Coffee** tip modal (`BuyCoffeeModal.tsx`) is clearly labelled as a voluntary personal SOL tip jar (`EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA`) with no promised financial return. |

---

## 2. Shared Security Module
- `src/lib/security.ts`:
  - `safeSecretEqual()` — UTF-8 length-checked `crypto.timingSafeEqual`.
  - `checkRateLimit()` — bounded in-memory sliding-window limiter per instance *(complements, does not replace, Vercel Firewall / edge WAF rate limiting in production)*.
  - `readJsonWithLimit()` — enforces UTF-8 byte limits against both `Content-Length` and actual body bytes (`413` / `400`).
  - `escapeHtml()` & `escapeTelegramMarkdown()` — output sanitization for Telegram alerts.

---

## 3. Known Limitations & Pre-Mainnet Checklist
- **Not a smart-contract audit:** No on-chain Rust/Anchor source review, formal verification, penetration testing, or fuzzing was conducted against the external pm-AMM binary.
- **Serverless rate limiting:** In-memory rate limits reset on cold starts and are scoped per serverless instance. Configure shared edge/WAF rate limits (e.g., Vercel Firewall or Redis/Upstash) before any high-traffic mainnet release.
- **Windowed signature scan:** `/api/og-pass` remains an advisory 40-signature check and must be replaced with a durable paginated indexer before granting financial entitlements.
- **Operator Key Rotation (Required Post-Deploy):**
  1. Deploy the hardened build to `https://tspsp.vercel.app`.
  2. Rotate API keys inside Vercel environment variables: `SOLANA_RPC_URL` and `SOLANA_DEVNET_RPC_URL` (in case legacy baseline endpoint returned them previously).
  3. Inspect RPC provider usage dashboards for unexpected spikes.
  4. Only configure `HELIUS_WEBHOOK_SECRET`, `ALERTS_API_SECRET`, or `DEMO_WALLET_ACCESS_TOKEN` with high-entropy random secrets when actively needed — and never fund any demo/judge key with mainnet assets.
