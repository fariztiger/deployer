'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { AnchorProvider } from '@anchor-lang/core';
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import {
  ComputeBudgetProgram,
  PublicKey,
  Transaction,
  VersionedTransaction,
} from '@solana/web3.js';
import { CU, MarketAccount, PmAmmClient, mapAnchorError } from '@pm-amm/sdk';
import {
  ArrowRightLeft,
  CheckCircle2,
  Cpu,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useExecutionMode } from '@/lib/executionMode';
import {
  DecodedMarketState,
  PM_AMM_DEVNET_MUSDC_MINT,
  PM_AMM_MARKET_DATA_SIZE,
  PM_AMM_PROGRAM_ID,
  decodeMarketAccount,
} from '@/lib/pmAmmHelpers';
import { createKeypairClient } from '@/lib/pmAmmBurner';
import { appendPmAmmLedger } from '@/lib/pmAmmStore';
import { scannerTx, shortSignature } from '@/lib/explorer';
import { confirmSignatureOutcome } from '@/lib/txStatus';

interface PortfolioMarketRow {
  publicKey: PublicKey;
  raw: MarketAccount;
  decoded: DecodedMarketState;
  yesBalance: number;
  noBalance: number;
  redeemablePairs: number;
}

interface CuTelemetry {
  op: 'redeemPair' | 'claimWinnings' | 'swap';
  label: string;
  units: number;
  ok: boolean;
  at: string;
  detail?: string;
}

interface RedeemPairPanelProps {
  onGoToPmAmm: () => void;
}

const fmt = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 });

/**
 * Ownership Control Panel — Native @pm-amm/sdk `redeemPair` (1 YES + 1 NO -> 1 mUSDC)
 * + exact `simulateTransaction` Compute Unit (CU) telemetry.
 *
 * Relocated inside Portfolio because complete-set burning is an asset/position
 * ownership exit (especially vital on EXPIRED, UNRESOLVED markets where normal
 * AMM `swap` rejects with `MarketExpired`).
 */
export function RedeemPairPanel({ onGoToPmAmm }: RedeemPairPanelProps) {
  const wallet = useWallet();
  const {
    mode,
    activeOnChainPubkey,
    burnerKeypair,
    judgeUnlocked,
    judgeKeypair,
    devnetConnection,
    refreshOnChainBalances,
  } = useExecutionMode();

  const paperMode = mode === 'paper';

  const [rows, setRows] = useState<PortfolioMarketRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedPda, setSelectedPda] = useState<string>('');
  const [pairInput, setPairInput] = useState<string>('1');
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [cuTelemetry, setCuTelemetry] = useState<CuTelemetry | null>(null);
  const [notice, setNotice] = useState<{
    kind: 'ok' | 'err';
    text: string;
    sig?: string;
  } | null>(null);

  const loadMarketsAndBalances = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const ro = PmAmmClient.readOnly(
        devnetConnection,
        PM_AMM_PROGRAM_ID,
        PM_AMM_DEVNET_MUSDC_MINT
      );
      const all = await ro.fetchAllMarkets(PM_AMM_MARKET_DATA_SIZE);
      const nowSecs = Math.floor(Date.now() / 1000);

      const mapped: PortfolioMarketRow[] = all.map((m) => ({
        publicKey: m.publicKey,
        raw: m.account,
        decoded: decodeMarketAccount(m.publicKey, m.account, nowSecs),
        yesBalance: 0,
        noBalance: 0,
        redeemablePairs: 0,
      }));

      // Scan the active wallet's YES/NO associated token accounts across every market.
      // RPC allows at most 100 accounts per getMultipleAccountsInfo request.
      if (activeOnChainPubkey && mapped.length > 0) {
        const tokenAccounts: PublicKey[] = [];
        for (const row of mapped) {
          tokenAccounts.push(getAssociatedTokenAddressSync(row.raw.yesMint, activeOnChainPubkey));
          tokenAccounts.push(getAssociatedTokenAddressSync(row.raw.noMint, activeOnChainPubkey));
        }

        const infos: Awaited<ReturnType<typeof devnetConnection.getMultipleAccountsInfo>> = [];
        for (let offset = 0; offset < tokenAccounts.length; offset += 100) {
          const batch = await devnetConnection.getMultipleAccountsInfo(
            tokenAccounts.slice(offset, offset + 100),
            'confirmed'
          );
          infos.push(...batch);
        }

        const parseSplAmount = (buf?: Buffer | Uint8Array | null) => {
          if (!buf || buf.length < 72) return 0;
          const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
          return Number(view.getBigUint64(64, true)) / 1_000_000;
        };

        for (let i = 0; i < mapped.length; i++) {
          const yes = parseSplAmount(infos[i * 2]?.data);
          const no = parseSplAmount(infos[i * 2 + 1]?.data);
          mapped[i].yesBalance = yes;
          mapped[i].noBalance = no;
          mapped[i].redeemablePairs = Math.max(0, Math.min(yes, no));
        }
      }

      // The picker is position-led: never show unrelated global expiry markets.
      const walletMarkets = mapped.filter((row) => row.yesBalance > 0 || row.noBalance > 0);
      walletMarkets.sort((a, b) => {
        const aCanClaim = a.decoded.resolved &&
          (a.decoded.winningSide === 1 ? a.yesBalance : a.noBalance) > 0 ? 1 : 0;
        const bCanClaim = b.decoded.resolved &&
          (b.decoded.winningSide === 1 ? b.yesBalance : b.noBalance) > 0 ? 1 : 0;
        if (aCanClaim !== bCanClaim) return bCanClaim - aCanClaim;
        if (b.redeemablePairs !== a.redeemablePairs) return b.redeemablePairs - a.redeemablePairs;
        const aExp = a.decoded.isExpired && !a.decoded.resolved ? 1 : 0;
        const bExp = b.decoded.isExpired && !b.decoded.resolved ? 1 : 0;
        if (aExp !== bExp) return bExp - aExp;
        return b.decoded.poolValueUsdc - a.decoded.poolValueUsdc;
      });

      setRows(walletMarkets);
      setSelectedPda((prev) => {
        if (prev && walletMarkets.some((r) => r.publicKey.toBase58() === prev)) return prev;
        return walletMarkets[0]?.publicKey.toBase58() ?? '';
      });
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to reach Devnet pm-AMM program right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [devnetConnection, activeOnChainPubkey]);

  useEffect(() => {
    void loadMarketsAndBalances();
  }, [loadMarketsAndBalances]);

  const selectedRow = useMemo(
    () => rows.find((r) => r.publicKey.toBase58() === selectedPda) ?? rows[0] ?? null,
    [rows, selectedPda]
  );

  const expiredUnresolvedCount = useMemo(
    () => rows.filter((r) => r.decoded.isExpired && !r.decoded.resolved).length,
    [rows]
  );

  const totalRedeemable = useMemo(
    () => rows.reduce((sum, r) => sum + r.redeemablePairs, 0),
    [rows]
  );

  const getSigningClient = useCallback((): PmAmmClient | null => {
    if (mode === 'devnet' && wallet.connected && wallet.publicKey && wallet.signTransaction) {
      const anchorWallet = {
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction.bind(wallet),
        signAllTransactions:
          wallet.signAllTransactions?.bind(wallet) ??
          (async <T extends Transaction | VersionedTransaction>(txs: T[]) => {
            const out: T[] = [];
            for (const t of txs) out.push(await wallet.signTransaction!(t));
            return out;
          }),
      };
      const provider = new AnchorProvider(devnetConnection, anchorWallet, {
        commitment: 'confirmed',
      });
      return PmAmmClient.fromProvider(provider, PM_AMM_PROGRAM_ID, PM_AMM_DEVNET_MUSDC_MINT);
    }
    if (mode === 'devnet' && judgeUnlocked && judgeKeypair) {
      return createKeypairClient(devnetConnection, judgeKeypair);
    }
    if (mode === 'burner' && burnerKeypair) {
      return createKeypairClient(devnetConnection, burnerKeypair);
    }
    return null;
  }, [mode, wallet, devnetConnection, burnerKeypair, judgeUnlocked, judgeKeypair]);

  const sendSignedTx = useCallback(
    async (tx: Transaction, signer: PublicKey): Promise<string> => {
      tx.feePayer = signer;
      tx.recentBlockhash = (await devnetConnection.getLatestBlockhash('confirmed')).blockhash;
      const localSigner =
        mode === 'burner'
          ? burnerKeypair
          : mode === 'devnet' && judgeUnlocked && judgeKeypair?.publicKey.equals(signer)
            ? judgeKeypair
            : null;
      if (localSigner) {
        tx.partialSign(localSigner);
        return await devnetConnection.sendRawTransaction(tx.serialize(), {
          skipPreflight: false,
          maxRetries: 3,
        });
      }
      if (!wallet.signTransaction) {
        throw new Error('Connected wallet does not support signTransaction.');
      }
      const signed = await wallet.signTransaction(tx);
      return await devnetConnection.sendRawTransaction(signed.serialize(), {
        skipPreflight: false,
        maxRetries: 3,
      });
    },
    [devnetConnection, mode, burnerKeypair, judgeUnlocked, judgeKeypair, wallet]
  );

  const selectedWinningBalance = selectedRow?.decoded.winningSide === 1
    ? selectedRow.yesBalance
    : selectedRow?.decoded.winningSide === 2
      ? selectedRow.noBalance
      : 0;
  const canClaimWinnings = Boolean(selectedRow?.decoded.resolved && selectedWinningBalance > 0);
  const requestedPairs = Number(pairInput);
  const canRedeemPair = Boolean(
    selectedRow && Number.isFinite(requestedPairs) && requestedPairs > 0 &&
    requestedPairs <= selectedRow.redeemablePairs + 0.000000001
  );

  const runPositionAction = async (
    action: 'redeemPair' | 'claimWinnings',
    simulateOnly: boolean
  ) => {
    setNotice(null);
    if (paperMode) {
      setNotice({
        kind: 'err',
        text: 'Paper trades are simulated and have no on-chain YES/NO tokens. Switch to Devnet or Burner to redeem wallet holdings.',
      });
      return;
    }
    if (!selectedRow) {
      setNotice({ kind: 'err', text: 'No pm-AMM market with tokens in this wallet is selected.' });
      return;
    }
    if (action === 'redeemPair' && !canRedeemPair) {
      setNotice({
        kind: 'err',
        text: `Redeem Pair needs equal YES + NO tokens. This wallet can redeem up to ${fmt(selectedRow.redeemablePairs)} pair(s).`,
      });
      return;
    }
    if (action === 'claimWinnings' && !canClaimWinnings) {
      setNotice({
        kind: 'err',
        text: 'Claim Winnings is available only after resolution and when this wallet holds winning-side tokens.',
      });
      return;
    }

    const client = getSigningClient();
    const signer = activeOnChainPubkey;
    if (!client || !signer) {
      setNotice({
        kind: 'err',
        text: 'Connect your Devnet wallet or switch to Burner in the navbar first.',
      });
      return;
    }

    const pairs = action === 'redeemPair' ? requestedPairs : 0;
    const amountRaw = Math.floor(pairs * 1_000_000);
    if (action === 'redeemPair' && amountRaw <= 0) return;

    const actionName = action === 'redeemPair' ? 'Redeem Pair' : 'Claim Winnings';
    setBusyLabel(simulateOnly ? `Simulating ${actionName}…` : `Executing ${actionName}…`);
    try {
      const ix = action === 'redeemPair'
        ? await client.ix.redeemPair({
            signer,
            market: selectedRow.publicKey,
            amount: amountRaw,
          })
        : await client.ix.claimWinnings({
            signer,
            market: selectedRow.publicKey,
          });
      const collateralAta = getAssociatedTokenAddressSync(PM_AMM_DEVNET_MUSDC_MINT, signer);
      const tx = new Transaction().add(
        ComputeBudgetProgram.setComputeUnitLimit({ units: CU.DEFAULT }),
        createAssociatedTokenAccountIdempotentInstruction(
          signer,
          collateralAta,
          signer,
          PM_AMM_DEVNET_MUSDC_MINT
        ),
        ix
      );
      tx.feePayer = signer;
      tx.recentBlockhash = (await devnetConnection.getLatestBlockhash('confirmed')).blockhash;

      const sim = await devnetConnection.simulateTransaction(tx);
      const units = typeof sim.value.unitsConsumed === 'number' ? sim.value.unitsConsumed : null;
      const logs = sim.value.logs ?? [];
      const simOk = !sim.value.err;
      const winningSideLabel = selectedRow.decoded.winningSide === 1 ? 'YES' : 'NO';

      if (units !== null) {
        setCuTelemetry({
          op: action,
          label: action === 'redeemPair'
            ? `redeemPair · ${fmt(pairs)} YES+NO`
            : `claimWinnings · ${fmt(selectedWinningBalance)} winning ${winningSideLabel}`,
          units,
          ok: simOk,
          at: new Date().toLocaleTimeString(),
          detail: simOk
            ? action === 'redeemPair'
              ? `Passed live RPC simulation on "${selectedRow.decoded.name}".`
              : `Passed live RPC simulation. Claim burns this wallet's YES/NO tokens and pays winning-side tokens 1:1.`
            : `Live RPC simulation rejected on "${selectedRow.decoded.name}".`,
        });
      }

      if (simulateOnly) {
        if (!simOk) {
          const mapped = mapAnchorError(
            new Error(`${logs.join('\n')} ${JSON.stringify(sim.value.err)}`)
          );
          setNotice({
            kind: 'err',
            text: mapped
              ? `Simulation rejected: ${mapped.name}${mapped.msg ? ` — ${mapped.msg}` : ''} (${units !== null ? `${units.toLocaleString()} CU` : 'no CU'}).`
              : `Simulation rejected for ${actionName.toLowerCase()}${units !== null ? ` (${units.toLocaleString()} CU measured)` : ''}.`,
          });
        } else {
          setNotice({
            kind: 'ok',
            text: action === 'redeemPair'
              ? `Simulation passed: ${fmt(pairs)} YES + ${fmt(pairs)} NO → ${fmt(pairs)} mUSDC (1:1)${units !== null ? ` · ${units.toLocaleString()} CU` : ''}.`
              : `Simulation passed: claim burns all this wallet's market tokens and pays ${fmt(selectedWinningBalance)} winning ${winningSideLabel} → about ${fmt(selectedWinningBalance)} mUSDC${units !== null ? ` · ${units.toLocaleString()} CU` : ''}.`,
          });
        }
        return;
      }

      const sig = await sendSignedTx(tx, signer);
      const cuNote = units !== null ? ` · ${units.toLocaleString()} CU` : '';
      const ledgerAmount = action === 'redeemPair' ? pairs : selectedWinningBalance;
      appendPmAmmLedger({
        label: action === 'redeemPair'
          ? `Redeem Pair · ${fmt(pairs)} YES+NO → ${fmt(pairs)} mUSDC${cuNote}`
          : `Claim Winnings · ${fmt(selectedWinningBalance)} ${winningSideLabel} → ~${fmt(selectedWinningBalance)} mUSDC${cuNote}`,
        sig,
        marketName: selectedRow.decoded.name,
        marketPda: selectedRow.publicKey.toBase58(),
        marketId: Number.isFinite(Number(selectedRow.decoded.marketId))
          ? Number(selectedRow.decoded.marketId)
          : undefined,
        notionalUsd: ledgerAmount,
        kind: 'claim',
        simulated: false,
      });
      setNotice({
        kind: 'ok',
        text: action === 'redeemPair'
          ? `Redeemed ${fmt(pairs)} complete pair${pairs === 1 ? '' : 's'} → ${fmt(pairs)} mUSDC (1:1)${cuNote}.`
          : `Claim submitted: winning ${winningSideLabel} tokens pay 1 mUSDC each; all YES/NO tokens in this market are burned.${cuNote}.`,
        sig,
      });

      void confirmSignatureOutcome(devnetConnection, sig, { timeoutMs: 45_000, pollMs: 800 })
        .then(({ outcome, error }) => {
          if (outcome === 'failed') {
            setNotice({ kind: 'err', text: `On-chain confirm failed: ${error ?? 'rejected'}`, sig });
          } else if (outcome === 'success') {
            void Promise.all([refreshOnChainBalances(), loadMarketsAndBalances()]);
          }
        })
        .catch(() => undefined);

      await Promise.all([refreshOnChainBalances(), loadMarketsAndBalances()]);
    } catch (err) {
      const mapped = mapAnchorError(err);
      setNotice({
        kind: 'err',
        text: mapped
          ? `${mapped.name}${mapped.msg ? ` — ${mapped.msg}` : ''}`
          : err instanceof Error
            ? err.message.slice(0, 220)
            : `${actionName} failed.`,
      });
    } finally {
      setBusyLabel(null);
    }
  };

  return (
    <section
      data-tour="portfolio-redeem"
      className="glass-card rounded-2xl border border-[#00F0FF]/30 bg-gradient-to-br from-[#00F0FF]/[0.05] via-[#0B0E1A]/90 to-[#14F195]/[0.04] p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#00F0FF]">
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Ownership Control · Redeem Pair (YES + NO → 1:1 mUSDC)
            </span>
            <span className="rounded-full border border-[#14F195]/40 bg-[#14F195]/10 px-2 py-0.5 font-mono text-[9px] font-bold text-[#14F195]">
              {paperMode ? 'SIMULATED PREVIEW' : 'LIVE @pm-amm/sdk · DEVNET'}
            </span>
            {expiredUnresolvedCount > 0 && (
              <span className="rounded-full border border-amber-400/45 bg-amber-400/15 px-2 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                {expiredUnresolvedCount} EXPIRED MARKET HOLDING{expiredUnresolvedCount === 1 ? '' : 'S'}
              </span>
            )}
          </div>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-300">
            Showing only markets where this wallet holds outcome tokens. <strong className="text-white">Redeem Pair</strong> burns equal YES + NO for <strong className="text-[#14F195]">1:1 mUSDC</strong>, before or after expiry. After a market resolves, <strong className="text-fuchsia-200">Claim Winnings</strong> burns both sides and pays each winning token 1 mUSDC; losing tokens receive no payout.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMarketsAndBalances()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1.5 font-mono text-[10px] font-bold text-slate-200 transition hover:border-[#00F0FF]/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Syncing…' : 'Sync Balances'}
          </button>
          <button
            type="button"
            onClick={onGoToPmAmm}
            className="inline-flex items-center gap-1 rounded-lg border border-[#00F0FF]/35 bg-[#00F0FF]/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#00F0FF] hover:bg-[#00F0FF]/20"
          >
            Trade pm-AMM →
          </button>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        {/* Market Picker & Balances */}
        <div className="space-y-3 lg:col-span-7">
          <div>
            <label
              htmlFor="redeem-market-select"
              className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400"
            >
              Wallet Markets ({rows.length} held · {fmt(totalRedeemable)} redeemable pairs)
            </label>
            <select
              id="redeem-market-select"
              value={selectedPda}
              onChange={(e) => {
                setSelectedPda(e.target.value);
                setNotice(null);
                const next = rows.find((r) => r.publicKey.toBase58() === e.target.value);
                if (next && next.redeemablePairs > 0) {
                  setPairInput(String(Number(next.redeemablePairs.toFixed(4))));
                }
              }}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 font-mono text-xs text-white outline-none focus:border-[#00F0FF]/60"
            >
              {rows.length === 0 ? (
                <option value="">
                  {loading
                    ? 'Scanning this wallet’s pm-AMM positions…'
                    : paperMode
                      ? 'Paper positions are simulated — switch to Devnet or Burner for on-chain tokens'
                      : !activeOnChainPubkey
                        ? 'Connect a Devnet wallet or switch to Burner to scan holdings'
                        : 'No pm-AMM YES/NO tokens found in this wallet'}
                </option>
              ) : (
                rows.map((r) => {
                  const winnerBalance = r.decoded.winningSide === 1 ? r.yesBalance : r.noBalance;
                  const tag = r.decoded.resolved
                    ? winnerBalance > 0 ? 'CLAIM WINNINGS' : 'RESOLVED · NO WIN'
                    : r.decoded.isExpired
                      ? 'EXPIRED · UNRESOLVED'
                      : 'ACTIVE';
                  return (
                    <option key={r.publicKey.toBase58()} value={r.publicKey.toBase58()}>
                      [{tag}] {r.decoded.name} — YES {fmt(r.yesBalance)} / NO {fmt(r.noBalance)} · {fmt(r.redeemablePairs)} pairs
                    </option>
                  );
                })
              )}
            </select>
          </div>

          {selectedRow && (
            <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
              <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
                <span className="block text-[9px] text-slate-400">YES HELD</span>
                <span className="mt-0.5 block font-bold tabular-nums text-[#14F195]">
                  {fmt(selectedRow.yesBalance)}
                </span>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
                <span className="block text-[9px] text-slate-400">NO HELD</span>
                <span className="mt-0.5 block font-bold tabular-nums text-rose-300">
                  {fmt(selectedRow.noBalance)}
                </span>
              </div>
              <div className="rounded-xl border border-[#00F0FF]/35 bg-[#00F0FF]/[0.07] p-2.5">
                <span className="block text-[9px] text-cyan-200">MAX REDEEMABLE</span>
                <button
                  type="button"
                  onClick={() =>
                    setPairInput(
                      selectedRow.redeemablePairs > 0
                        ? String(Number(selectedRow.redeemablePairs.toFixed(4)))
                        : '1'
                    )
                  }
                  className="mt-0.5 block font-bold tabular-nums text-[#00F0FF] underline decoration-dotted"
                >
                  {fmt(selectedRow.redeemablePairs)} pairs
                </button>
              </div>
            </div>
          )}

          {selectedRow && (
            <p className="rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[10px] leading-relaxed text-slate-300">
              {selectedRow.decoded.resolved
                ? canClaimWinnings
                  ? `Resolved: claim burns this wallet’s YES + NO tokens and pays ${fmt(selectedWinningBalance)} ${selectedRow.decoded.winningSide === 1 ? 'YES' : 'NO'} winning tokens at 1 mUSDC each. Losing tokens pay 0.`
                  : 'Resolved, but this wallet has no winning-side tokens to claim. Losing tokens have no payout.'
                : selectedRow.decoded.isExpired
                  ? 'Expired but unresolved: normal AMM swaps are closed. Matched YES + NO pairs can still be redeemed 1:1.'
                  : 'Active market: only matched YES + NO pairs can be redeemed. A one-sided holding is not a complete redeem pair.'}
            </p>
          )}

          {loadError && (
            <p className="rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-2 font-mono text-[10px] text-rose-200">
              {loadError}
            </p>
          )}
        </div>

        {/* Action Ticket + CU Telemetry */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-black/40 p-3.5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span className="font-bold uppercase tracking-wider text-slate-300">
                {selectedRow?.decoded.resolved ? 'Resolved Market Actions' : 'Pairs to Burn (1:1 mUSDC)'}
              </span>
              {selectedRow?.decoded.isExpired && !selectedRow.decoded.resolved && (
                <span className="font-bold text-amber-300">Swap locked · Redeem Pair still open</span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                type="number"
                min="0.000001"
                step="0.1"
                max={selectedRow?.redeemablePairs}
                value={pairInput}
                onChange={(e) => setPairInput(e.target.value)}
                disabled={paperMode || !selectedRow || selectedRow.redeemablePairs <= 0}
                aria-label="Pair amount to redeem for mUSDC"
                className="w-28 rounded-xl border border-white/15 bg-[#080B14] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#00F0FF]/60 disabled:opacity-50"
              />
              <button
                type="button"
                disabled={Boolean(busyLabel) || paperMode || !canRedeemPair}
                onClick={() => void runPositionAction('redeemPair', true)}
                title="Simulate Redeem Pair and measure exact Compute Units"
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 font-mono text-[11px] font-bold text-slate-100 transition hover:border-[#00F0FF]/60 hover:text-[#00F0FF] disabled:opacity-45"
              >
                <Cpu className="h-3.5 w-3.5" />
                Sim Redeem
              </button>
              <button
                type="button"
                disabled={Boolean(busyLabel) || paperMode || !canRedeemPair}
                onClick={() => void runPositionAction('redeemPair', false)}
                className="rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#14F195] px-3 py-2 font-mono text-[11px] font-extrabold text-[#050810] transition hover:brightness-110 disabled:opacity-40"
              >
                {busyLabel ? 'Working…' : 'Redeem Pair'}
              </button>
              {selectedRow?.decoded.resolved && (
                <>
                  <button
                    type="button"
                    disabled={Boolean(busyLabel) || paperMode || !canClaimWinnings}
                    onClick={() => void runPositionAction('claimWinnings', true)}
                    title="Simulate Claim Winnings and measure exact Compute Units"
                    className="inline-flex items-center gap-1 rounded-xl border border-fuchsia-300/25 bg-fuchsia-300/[0.06] px-3 py-2 font-mono text-[11px] font-bold text-fuchsia-100 transition hover:border-fuchsia-300/60 disabled:opacity-45"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    Sim Claim
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyLabel) || paperMode || !canClaimWinnings}
                    onClick={() => void runPositionAction('claimWinnings', false)}
                    title="Claim winning outcome tokens; the instruction burns all YES and NO tokens held for this market"
                    className="rounded-xl border border-fuchsia-300/45 bg-fuchsia-300/15 px-3 py-2 font-mono text-[11px] font-extrabold text-fuchsia-100 transition hover:bg-fuchsia-300/25 disabled:opacity-40"
                  >
                    {busyLabel ? 'Working…' : 'Claim Winnings'}
                  </button>
                </>
              )}
            </div>
            {paperMode && <p className="mt-2 text-[10px] leading-relaxed text-amber-200">Paper mode has no on-chain outcome tokens. Switch to Devnet or Burner to use these actions.</p>}
          </div>

          {/* Exact Compute Unit (CU) Telemetry Pill */}
          <div className="rounded-xl border border-[#00F0FF]/30 bg-[#00F0FF]/[0.06] px-3 py-2 font-mono text-[10px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Cpu className="h-3 w-3 text-[#00F0FF]" />
                CU Telemetry:
              </span>
              {cuTelemetry ? (
                <span
                  className={`font-bold tabular-nums ${
                    cuTelemetry.ok ? 'text-[#14F195]' : 'text-amber-300'
                  }`}
                >
                  {cuTelemetry.op} · {cuTelemetry.units.toLocaleString()} CU · {cuTelemetry.at}
                </span>
              ) : (
                <span className="text-slate-400">Simulate an available action to measure</span>
              )}
            </div>
            {cuTelemetry?.detail && (
              <p className="mt-1 text-[9px] leading-snug text-slate-400">{cuTelemetry.detail}</p>
            )}
          </div>
        </div>
      </div>

      {/* Execution / Simulation Feedback with Sovereign Scan link */}
      {notice && (
        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 font-mono text-[11px] ${
            notice.kind === 'ok'
              ? 'border-[#14F195]/40 bg-[#14F195]/10 text-[#14F195]'
              : 'border-rose-400/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            {notice.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span className="break-words">{notice.text}</span>
          </span>
          {notice.sig && (
            <a
              href={scannerTx(notice.sig, 'devnet')}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#14F195]/50 bg-[#14F195]/15 px-2.5 py-1 text-[10px] font-bold text-[#14F195] hover:bg-[#14F195]/25"
            >
              <ShieldCheck className="h-3 w-3" />
              Sovereign Scan ({shortSignature(notice.sig)})
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}
