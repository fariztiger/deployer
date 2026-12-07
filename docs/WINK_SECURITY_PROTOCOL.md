# WINK Security Protocol — Official Architecture & Tokenomics Blueprint (`v1.0`)

> **Status:** Post-Hackathon Architecture & Security Specification *(Roadmap / Future Vision companion to **Sovereign Predict**)*  
> **Organization:** The Sovereign Protocol Group  
> **Open Registry Repo:** `https://github.com/The-Sovereign-Protocol-Group/wink-open-registry`  
> **Companion Hub:** `https://wink-ten-sigma.vercel.app` (`v2.1.0`) · **Flagship Terminal:** `https://tspsp.vercel.app`  
> **In-App Explorer:** `https://tspsp.vercel.app/scanner` (**Sovereign Scan**)  
> **Version / Date:** `v1.0` · **December 2026**
>
> *"A blink is closing and opening both eyes (usually an automatic reflex), while a wink is closing and opening just one eye (usually on purpose to send a signal). Key Differences • Eyes used: Blinking uses both eyes. Winking uses one eye."* 😉👁️

---

## 0. Honest Build-Stage Disclosure (Real vs. Demo vs. Vision)

| Layer | Current Status | Details |
| :--- | :--- | :--- |
| **Wink Hub Runner, `/api/proxy`, `/api/demo/blink`, TX Simulator, 7 Skins, `/api/og`, `/embed.js`, MV3 Extension (`v2.0.1`)** | **REAL (Shipped)** | Live SSRF-protected Solana Actions `v2.2.1` client with pre-sign base64 TX decoder, RPC state simulation, and Sovereign Scan TX receipts. |
| **Open Trust Registry JSON (`/api/registry`) & Drag-Drop Artwork Studio (`/studio`)** | **DEMO / STATIC (Shipped)** | Dialect-compatible JSON allowlist/blocklist (`src/config/registry.json` + `EXTRA_TRUSTED_HOSTS`) and 100% client-side local artwork card preview. |
| **On-Chain `Wink Escrow` PDA, 14-Pt Cryptographic Attestation, L2 Optimistic Blink Jail, Merkle Distributor, `$WINK` Token & Soulbound Badge NFTs** | **FUTURE VISION (This Spec)** | Architecture designed for post-hackathon mainnet deployment; **no `$WINK` token has been minted or sold**. |

---

## 1. Problem Statement

Solana Actions & Blinks turn any URL on X, Discord, or Telegram into an executable transaction card. That same superpower creates **four systemic attack surfaces**:

1. **Centralized Viewer Dependency:** Third-party unfurlers (e.g. `dial.to`) represent a single point of failure (`503 DEPLOYMENT_PAUSED` breaks healthy ecosystem Blinks overnight).
2. **Blind Signing & Drainer Payloads:** Malicious Action APIs pass benign `GET` metadata (fake airdrop/mint art) while returning a disguised `POST` transaction containing `SetAuthority`, hidden `SystemProgram.transfer` drainers, `Approve` delegation traps, or malicious ALT (Address Lookup Table) substitutions.
3. **Opaque, Slow Allowlists:** Closed centralized registries block legitimate indie builders while failing to stop burner phishing domains spun up in 60 seconds.
4. **High L1 Governance Gas Costs:** Recording every individual user spam report directly on Solana L1 creates rent/compute bloat and encourages griefing unless bonded and batched.

**Wink** solves all four by pairing a **zero-lock-in self-hosted Action runner** with an **economically bonded, optimistically verified Open Security Registry**.

---

## 2. The 14-Point Wink Inspector (`Wink Guard`)

Every Solana Action URL loaded by Wink Web, `/embed.js`, or the Wink Chrome MV3 Extension passes a deterministic **14-point automated audit** split across **4 layers** (maximum `100` security points).

### Layer A — Transport, Origin & Spec Hygiene (Checks 1–4 · 25 pts)
| # | Check ID | What Is Verified | Fail Severity | Weight |
| :--- | :--- | :--- | :--- | :---: |
| **1** | `HTTPS_STRICT` | Final resolved Action endpoint uses valid TLS (`https://`); HTTP rejected outside `localhost`. | **CRITICAL** | `8` |
| **2** | `SSRF_SAFE_HOST` | DNS resolution rejects private IPv4/IPv6 ranges (`10/8`, `172.16/12`, `192.168/16`, `127/8`, `169.254/16`, `::1`, `fc00::/7`) & redirects capped (`≤3` hops). | **CRITICAL** | `7` |
| **3** | `CORS_PREFLIGHT` | `OPTIONS` / `GET` advertises valid `Access-Control-Allow-Origin`, `X-Action-Version` (`2.2.1` / `2.4`), and `X-Blockchain-Ids` (CAIP-2). | **MEDIUM** | `5` |
| **4** | `ACTIONS_JSON_BIND` | If resolved via domain root, `/.well-known/actions.json` or `/actions.json` maps cleanly without cross-origin hijacking (`same-origin` or declared allowlist). | **MEDIUM** | `5` |

### Layer B — Metadata & Anti-Spoofing Integrity (Checks 5–7 · 15 pts)
| # | Check ID | What Is Verified | Fail Severity | Weight |
| :--- | :--- | :--- | :--- | :---: |
| **5** | `SCHEMA_VALID` | Required fields present: `title` (≤80 chars), `description`, `icon` (safe HTTPS image, non-SVG script), `label`, and well-formed `links.actions[]`. | **LOW** | `5` |
| **6** | `HOMOGRAPH_GUARD` | Punycode / IDN / confusable Unicode detection + Levenshtein typosquat check against top verified Solana hosts (e.g. `jup1ter`, `ph4ntom`, `so1flare`). | **HIGH** | `6` |
| **7** | `HREF_ORIGIN_MATCH` | All `links.actions[].href` endpoints share the audited apex domain or an explicitly verified API origin (prevents bait-and-switch redirect POSTs). | **HIGH** | `4` |

### Layer C — Transaction Payload Forensics (Checks 8–11 · 35 pts)
| # | Check ID | What Is Verified | Fail Severity | Weight |
| :--- | :--- | :--- | :--- | :---: |
| **8** | `TX_DECODE_CLEAN` | `POST { account }` returns a valid serialized Legacy or Versioned (`v0`) transaction matching the declared CAIP-2 cluster blockhash window. | **CRITICAL** | `7` |
| **9** | `PROGRAM_ALLOWLIST` | Every top-level & ALT-referenced `programId` is decoded against verified programs (System, SPL Token/2022, ATA, ComputeBudget, Memo, Jupiter, `@pm-amm/sdk`, etc.); unknown bytecode is flagged. | **HIGH** | `10` |
| **10** | `AUTHORITY_TRAP_SCAN` | Flags dangerous instructions: `Token::SetAuthority`, `Token::CloseAccount` to foreign destination, `Token::Approve` unlimited delegate, `System::Assign`, `Nonce::Authorize`. | **CRITICAL** | `12` |
| **11** | `FEE_PAYER_ISOLATION` | Verifies `feePayer` equals the connected signer (or explicitly flagged sponsor), no suspicious extra unsigned required signers, and no abnormal priority-fee siphon (`ComputeBudget`). | **HIGH** | `6` |

### Layer D — Simulation, Chaining & Reputation (Checks 12–14 · 25 pts)
| # | Check ID | What Is Verified | Fail Severity | Weight |
| :--- | :--- | :--- | :--- | :---: |
| **12** | `RPC_SIM_STATE_DIFF` | Runs `simulateTransaction` with `replaceRecentBlockhash: true` & computes exact pre/post **SOL lamport delta**, **SPL balance delta**, and **Compute Units (`CU`) consumed** before wallet popup. | **CRITICAL** | `12` |
| **13** | `CHAINED_NEXT_AUDIT` | If response uses `links.next` (Chained Actions v2.2+), validates next `href` origin & ensures `post` chaining cannot silently escalate asset drain across steps. | **MEDIUM** | `5` |
| **14** | `REGISTRY_REPUTATION` | Cross-checks host, target program IDs, and recipient pubkeys against **Wink Open Registry** (`trusted` / `unknown` / `watchlist` / `jailed_malicious`) + L1 Merkle proof root. | **CRITICAL** | `8` |

### Risk Verdict Bands
| Score | Verdict | UX Behavior in Wink Runner & MV3 Extension |
| :---: | :--- | :--- |
| **`85 – 100`** | `SAFE / VERIFIED` *(green)* | Smooth 1-click preview with Sovereign Scan post-TX proof link. |
| **`60 – 84`** | `CAUTION / UNVERIFIED` *(amber)* | Expanded Pre-Sign TX Shield showing exact SOL/SPL balance deltas & CU. |
| **`30 – 59`** | `WATCHLIST` *(orange)* | Interstitial warning modal + forced explicit checkbox before wallet signing. |
| **`0 – 29`** *(or ANY `CRITICAL` drainer / Jailed match)* | **`JAILED / BLOCKED`** *(red)* | Hard-blocked by `/api/proxy` (`HTTP 403 HOST_BLOCKED`) & red overlay in MV3 extension. |

---

## 3. Wink Escrow PDA & Community "Blink Jail" Bond Economics

To keep the Open Registry **spam-proof, Sybil-resistant, and permissionless**, any community hunter can file a **Red Flag Case** backed by a refundable **SOL inspection bond** locked inside a deterministic **Wink Escrow PDA**.

### 3.1 PDA Layout (Anchor / Solana L1 — Future Program)
```text
Seeds: ["wink_case", sha256(normalized_host_or_program), case_nonce_u64_le]
```
| Field | Type | Description |
| :--- | :--- | :--- |
| `reporter` | `Pubkey` | Wallet posting the SOL inspection bond |
| `target_hash` | `[u8; 32]` | SHA-256 of canonicalized Action URL / apex host / program ID |
| `evidence_cid` | `[u8; 64]` | IPFS / Arweave / GitHub PR immutable hash of JSON evidence bundle |
| `bond_lamports` | `u64` | Locked SOL bond (minimum tier e.g. `0.05 SOL`) |
| `badge_tier` | `u8` | Reporter's Soulbound Badge NFT tier (`0`–`3`) snapshotted at filing |
| `created_at` | `i64` | Unix timestamp of case admission |
| `challenge_deadline` | `i64` | `created_at + window` (`24h` fast-track drainer / `48h` standard / `72h` high-TVL host) |
| `status` | `CaseStatus` | `StagedL2` · `Challenged` · `ConfirmedMalicious` · `Watchlist` · `RejectedFalse` |

### 3.2 Canonical Settlement & Fee Rules (Anti-Griefing)

| Case Outcome | Reporter SOL Bond Refund | Protocol Inspection Fee / Slash | `$WINK` Epoch Reward | Registry Effect |
| :--- | :---: | :---: | :---: | :--- |
| **Confirmed Malicious** *(Base — Tier 0)* | **75% refunded** | **25% inspection fee** *(retained to fund automated verifiers & L1 anchoring)* | **Eligible** *(1.0× weight)* | Host / program **JAILED (`malicious`)** in next L1 Merkle root |
| **Confirmed Malicious** *(Tier 1 Bronze SBT)* | **80% refunded** | **20% inspection fee** | **Eligible** *(1.25× weight)* | Host / program **JAILED (`malicious`)** |
| **Confirmed Malicious** *(Tier 2 Silver SBT)* | **85% refunded** | **15% inspection fee** | **Eligible** *(1.6× weight)* | Host / program **JAILED (`malicious`)** |
| **Confirmed Malicious** *(Tier 3 Gold / Guardian SBT)* | **90% refunded** | **10% inspection fee** | **Eligible** *(2.2× weight)* | Host / program **JAILED (`malicious`)** |
| **Watchlist / Inconclusive** *(unverified risk, not proven drainer)* | **60% refunded** | **40% review fee** | `0` *(no penalty strike)* | Tagged **`watchlist`** *(amber warning)* |
| **False / Spam / Griefing Report** | **25% refunded** | **75% slashed** *(50% challenger reward / 25% treasury)* | **`0` + Accuracy Strike** | Host cleared; repeat offenders lose SBT rank |

> **Why keep an inspection fee (10%–25%) even on confirmed malicious reports?**  
> Running deterministic replay sandboxes, multi-RPC simulations, DNS snapshots, and archiving signed transaction evidence costs real compute and storage. A declining fee tied to **Soulbound Badge tier (`25% → 10%`)** guarantees protocol sustainability while richly rewarding proven high-accuracy security hunters via lower friction **and** higher monthly `$WINK` epoch weights.

---

## 4. L2 Staging, Optimistic Rollup Window & Batched L1 Anchoring

Instead of paying full Solana L1 state rent for every single raw report, Wink runs a **two-tier rollup architecture**:

```text
  [Community Reporter UI] ──(Red Flag JSON + Proof + SOL Bond)──► [L2 Staging Queue / Open Registry PR]
                                                                              │
                                                                 (14-Pt Automated Replay Sandbox)
                                                                              │
                                                                              ▼
                                                        ┌───────────────────────────────────────────┐
                                                        │  OPTIMISTIC ROLLUP CHALLENGE WINDOW       │
                                                        │  • 24h: Active drainer w/ raw TX proof    │
                                                        │  • 48h: Standard phishing / spoofed host  │
                                                        │  • 72h: Previously trusted / high-traffic │
                                                        └─────────────────────┬─────────────────────┘
                                                                              │
                                              ┌───────────────────────────────┴───────────────────────────────┐
                                              ▼ (Unchallenged)                                                ▼ (Disputed w/ counter-bond)
                                 [Auto-Finalized Verdict]                                        [Guardian Quorum Arbitration]
                                              │                                                               │
                                              └───────────────────────────────┬───────────────────────────────┘
                                                                              ▼
                                                  [Batched L1 Merkle Root Anchor (1 TX / batch)]
                                                                              │
                                                                              ▼
                                             [Wink Web / MV3 Extension / Sovereign Scan Sync (<5s)]
```

### Batch Benefits
- **Gas Efficiency:** Anchoring **1,000 cases** as a single **32-byte SHA-256 Merkle root** on Solana L1 requires **1 transaction (~5,000 lamports)** instead of 1,000 individual PDAs.
- **Full Auditability:** Any user or wallet can download the open JSON snapshot from `The-Sovereign-Protocol-Group/wink-open-registry` and verify any host's `malicious` / `trusted` status against the on-chain L1 Merkle root in `O(log N)` hashes.
- **Emergency Circuit Breaker (Soft Warning):** During the `24–72h` optimistic window, unfinalized high-confidence drainer reports show an **amber/orange soft warning** (`Pending L2 Verification`) immediately so users aren't drained while waiting for finality — without unfairly hard-banning a legitimate project before it can counter-bond!

---

## 5. Monthly Epoch `$WINK` Merkle Distributor & Soulbound Badge NFTs

### 5.1 Epoch Cadence
- **1 Epoch = 1 Calendar Month** *(UTC `00:00` on the 1st of each month → `23:59:59` on the last day)*.
- At epoch close:
  1. Finalized L2 outcomes are aggregated into a deterministic reward snapshot (`epoch-YYYY-MM.json`).
  2. Each hunter's score is computed:  
     $$\text{Score}_i = \sum_{c \in \text{Confirmed}_i} \text{SeverityWeight}(c) \times \text{FirstReporterBonus}(c) \times \text{TierMultiplier}_i$$
     - `CRITICAL` drainer proof: `3.0×` · `HIGH` spoof/phishing: `2.0×` · `MEDIUM` broken/malformed hijacks: `1.0×`
     - Duplicate reports of an already-staged host receive `0.1×` corroboration credit (prevents copy-paste farming).
  3. A **Merkle Distributor Root** is published on Solana L1.
  4. Reporters claim their monthly `$WINK` allocation (plus accumulated **SOL bond refunds** immediately post-case finalization) in a single click, verifiable on **Sovereign Scan** (`/scanner/tx/<sig>`).

### 5.2 Soulbound Badge NFT Tiers (Token-2022 `NonTransferable`)
Badges are **strictly non-transferable** (cannot be bought, sold, or farmed across disposable wallets):

| Tier | Badge Name | Unlock Criteria | Malicious Bond Fee / Refund | `$WINK` Multiplier | Governance Role |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **0** | Scout *(unbadged)* | Default wallet | **25% fee / 75% refund** | `1.0×` | Submit reports |
| **1** | Bronze Watcher | `≥ 3` confirmed, `≥ 75%` accuracy | **20% fee / 80% refund** | `1.25×` | Submit + corroborate |
| **2** | Silver Sentinel | `≥ 12` confirmed, `≥ 85%` accuracy, `≤ 1` false in 90d | **15% fee / 85% refund** | `1.6×` | Fast-track review vote |
| **3** | Gold Guardian | `≥ 30` confirmed, `≥ 92%` accuracy, active ≥ 3 epochs | **10% fee / 90% refund** | `2.2×` | Challenge quorum arbitrator |

### 5.3 High-Level `$WINK` Tokenomics *(Illustrative Draft — Subject to Audit)*
- **Utility Only (Non-Equity):** Governance weight on disputed Blink Jail appeals, API rate-limit tier unlocking for institutional wallet integrations, and verifier node staking.
- **Proposed Fixed Cap:** `100,000,000 $WINK` *(zero mint authority post-genesis)*.
  - `45%` — **Security Hunter Monthly Epoch Pool** *(48-month decaying emission curve)*
  - `20%` — **Ecosystem & Wallet Integration Grants** *(Dialect-compatible SDKs, explorers, wallets)*
  - `15%` — **Core Contributors & Security Research** *(12-month cliff, 36-month linear vest)*
  - `10%` — **Protocol Liquidity & Market Stability**
  - `10%` — **DAO Dispute Reserve & Bug Bounties**
- **Fee Allocation (SOL Inspection Fees + Slashed Bonds):**
  - `50%` → Automated sandbox RPC / archive infrastructure & L1 Merkle anchoring gas
  - `30%` → Successful dispute challengers & Gold Guardian arbitration pool
  - `20%` → Protocol Treasury (`FiS6qMJDStCdmYFA1cAJLyJzyktkknDNLx62sAfNgLLT`)

---

## 6. Red Flag Case JSON Schema (`wink-open-registry`)

Every submission to `https://github.com/The-Sovereign-Protocol-Group/wink-open-registry` (via the public submission UI or direct GitHub PR into `cases/pending/<case-id>.json`) conforms to this canonical schema:

```json
{
  "schemaVersion": "1.0.0",
  "caseId": "WINK-2026-12-0001",
  "submittedAt": "2026-12-07T08:00:00Z",
  "cluster": "mainnet-beta",
  "target": {
    "type": "action_url",
    "url": "https://example-spoof.xyz/api/actions/claim",
    "host": "example-spoof.xyz",
    "programIds": ["..."],
    "recipientAddresses": ["..."]
  },
  "classification": {
    "category": "wallet_drainer",
    "severity": "critical",
    "failedChecks": [6, 10, 12],
    "inspectorScore": 14
  },
  "evidence": {
    "summary": "Claims free airdrop on GET; POST injects SPL Token SetAuthority + 99% SOL drain.",
    "rawActionGetHash": "sha256:...",
    "simulatedTxBase64": "<optional truncated/sanitized tx>",
    "simulationDeltas": {
      "solDeltaLamports": -950000000,
      "unitsConsumed": 24180,
      "flaggedInstructions": ["Tokenkeg::SetAuthority", "System::Transfer"]
    },
    "referenceTxSig": "<optional confirmed victim tx>",
    "sovereignScanUrl": "https://tspsp.vercel.app/scanner/tx/<sig>?cluster=mainnet-beta",
    "screenshots": ["https://..."]
  },
  "reporter": {
    "wallet": "<Solana pubkey>",
    "badgeTier": 0,
    "bondSol": 0.05,
    "bondEscrowTx": "<pending_l2_or_sig>",
    "signatureMessage": "wink-report:WINK-2026-12-0001:sha256:...",
    "walletSignature": "<ed25519 base58 signature>"
  },
  "optimisticWindow": {
    "durationHours": 24,
    "status": "staged_l2",
    "challengeDeadline": "2026-12-08T08:00:00Z"
  }
}
```

---

## 7. Security & Threat Model Safeguards

| Threat Vector | Mitigation |
| :--- | :--- |
| **Competitor DDoS / False-Reporting a Legit Project** | Minimum SOL bond + **75% slash** on false reports + `72h` optimistic window for previously trusted hosts + soft warning only until finalized. |
| **Sybil Self-Reporting (`$WINK` Farming)** | **25% inspection fee** makes spamming fake burner domains unprofitable unless the malicious host shows genuine on-chain/external distribution telemetry + corroboration check. |
| **Bait-and-Switch After Audit (Cloaking)** | Reporter evidence bundles include signed `GET`/`POST` response hashes + user-agent replay from independent verifier IPs + periodic re-scans. |
| **PII / Malware in Uploaded Evidence** | Submission UI enforces strict MIME allowlist (`PNG`/`WebP`/`JPG`, stripped EXIF, max 5 MB), never executes SVGs/HTML, and sanitizes base64 transactions via read-only `VersionedTransaction.deserialize`. |
| **Wallet Impersonation** | Every report requires an **off-chain `signMessage` Ed25519 signature** proving control of the reporter's Solana pubkey (zero private keys, zero asset approval required for metadata filing). |

---

*Authored by **The Sovereign Protocol Group** · Companion blueprint to Sovereign Predict (`https://tspsp.vercel.app`) & Wink Hub (`https://wink-ten-sigma.vercel.app`).*  
*Founder Appreciation (Solana Mainnet): `EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA` — [Verify on Sovereign Scan ↗](https://tspsp.vercel.app/scanner/account/EbNpPE574TXYdwExiCayrhWekNntx6dCTsNSWHgPDyaA?cluster=mainnet-beta).*
