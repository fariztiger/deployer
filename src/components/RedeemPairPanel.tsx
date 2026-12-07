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
  op: 'redeemPair' | 'swap';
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

      // Fetch user's YES/NO SPL balances for top 15 markets (batched via getMultipleAccountsInfo)
      const sortedBase = mapped
        .sort((a, b) => {
          // Prioritize expired-unresolved first, then highest TVL
          const aExp = a.decoded.isExpired && !a.decoded.resolved ? 1 : 0;
          const bExp = b.decoded.isExpired && !b.decoded.resolved ? 1 : 0;
          if (aExp !== bExp) return bExp - aExp;
          return b.decoded.poolValueUsdc - a.decoded.poolValueUsdc;
        })
        .slice(0, 20);

      if (activeOnChainPubkey && sortedBase.length > 0) {
        const atas: PublicKey[] = [];
        for (const r of sortedBase) {
          atas.push(getAssociatedTokenAddressSync(r.raw.yesMint, activeOnChainPubkey));
          atas.push(getAssociatedTokenAddressSync(r.raw.noMint, activeOnChainPubkey));
        }
        try {
          const infos = await devnetConnection.getMultipleAccountsInfo(atas, 'confirmed');
          for (let i = 0; i < sortedBase.length; i++) {
            const yesInfo = infos[i * 2];
            const noInfo = infos[i * 2 + 1];
            const parseSplAmount = (buf?: Buffer | Uint8Array | null) => {
              if (!buf || buf.length < 72) return 0;
              const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
              const raw = dv.getBigUint64(64, true);
              return Number(raw) / 1_000_000;
            };
            const y = parseSplAmount(yesInfo?.data);
            const n = parseSplAmount(noInfo?.data);
            sortedBase[i].yesBalance = y;
            sortedBase[i].noBalance = n;
            sortedBase[i].redeemablePairs = Math.max(0, Math.min(y, n));
          }
        } catch {
          // Non-fatal: keep zero balances if RPC rejects batch call
        }
      }

      // Surface markets where user holds redeemable pairs or YES/NO at the very top
      sortedBase.sort((a, b) => {
        if (b.redeemablePairs !== a.redeemablePairs) return b.redeemablePairs - a.redeemablePairs;
        const bHold = b.yesBalance + b.noBalance;
        const aHold = a.yesBalance + a.noBalance;
        if (bHold !== aHold) return bHold - aHold;
        const aExp = a.decoded.isExpired && !a.decoded.resolved ? 1 : 0;
        const bExp = b.decoded.isExpired && !b.decoded.resolved ? 1 : 0;
        if (aExp !== bExp) return bExp - aExp;
        return b.decoded.poolValueUsdc - a.decoded.poolValueUsdc;
      });

      setRows(sortedBase);
      setSelectedPda((prev) => {
        if (prev && sortedBase.some((r) => r.publicKey.toBase58() === prev)) return prev;
        return sortedBase[0]?.publicKey.toBase58() ?? '';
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

  const runRedeemPair = async (simulateOnly: boolean) => {
    setNotice(null);
    const pairs = Number(pairInput);
    if (!Number.isFinite(pairs) || pairs <= 0) {
      setNotice({ kind: 'err', text: 'Enter a valid pair amount greater than 0.' });
      return;
    }

    if (paperMode) {
      const simCu = 18_420;
      setCuTelemetry({
        op: 'redeemPair',
        label: `Paper preview (${fmt(pairs)} pair${pairs === 1 ? '' : 's'})`,
        units: simCu,
        ok: true,
        at: new Date().toLocaleTimeString(),
        detail: 'Simulated estimate — switch navbar to Burner or Devnet for live RPC CU telemetry.',
      });
      setNotice({
        kind: 'ok',
        text: simulateOnly
          ? `Paper preview: burning ${fmt(pairs)} YES + ${fmt(pairs)} NO returns ${fmt(pairs)} mUSDC (1:1). Switch to Burner/Devnet for real on-chain execution.`
          : `Paper preview only — switch mode to Burner or Devnet in the navbar to burn real Devnet YES+NO tokens.`,
      });
      return;
    }

    if (!selectedRow) {
      setNotice({ kind: 'err', text: 'Select a pm-AMM market first.' });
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

    const amountRaw = Math.floor(pairs * 1_000_000);
    if (amountRaw <= 0) return;

    setBusyLabel(simulateOnly ? 'Simulating redeemPair CU…' : 'Executing redeemPair (1:1)…');
    try {
      const ix = await client.ix.redeemPair({
        signer,
        market: selectedRow.publicKey,
        amount: amountRaw,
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

      if (units !== null) {
        setCuTelemetry({
          op: 'redeemPair',
          label: `redeemPair · ${fmt(pairs)} YES+NO`,
          units,
          ok: simOk,
          at: new Date().toLocaleTimeString(),
          detail: simOk
            ? `Passed live RPC simulation on "${selectedRow.decoded.name}".`
            : `Reverted during simulation (holds ${fmt(selectedRow.yesBalance)} YES / ${fmt(selectedRow.noBalance)} NO).`,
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
              : `Simulation rejected — wallet holds ${fmt(selectedRow.yesBalance)} YES & ${fmt(selectedRow.noBalance)} NO${units !== null ? ` (${units.toLocaleString()} CU measured)` : ''}.`,
          });
        } else {
          setNotice({
            kind: 'ok',
            text: `Simulation passed! Burning ${fmt(pairs)} YES + ${fmt(pairs)} NO → ${fmt(pairs)} mUSDC (1:1)${units !== null ? ` · exact ${units.toLocaleString()} CU consumed` : ''}. Valid even after market expiry.`,
          });
        }
        return;
      }

      const sig = await sendSignedTx(tx, signer);
      const cuNote = units !== null ? ` · ${units.toLocaleString()} CU` : '';
      appendPmAmmLedger({
        label: `Redeem Pair · ${fmt(pairs)} YES+NO → ${fmt(pairs)} mUSDC${cuNote}`,
        sig,
        marketName: selectedRow.decoded.name,
        marketPda: selectedRow.publicKey.toBase58(),
        marketId: Number.isFinite(Number(selectedRow.decoded.marketId))
          ? Number(selectedRow.decoded.marketId)
          : undefined,
        notionalUsd: pairs,
        kind: 'claim',
        simulated: false,
      });
      setNotice({
        kind: 'ok',
        text: `Redeemed ${fmt(pairs)} complete pair${pairs === 1 ? '' : 's'} → ${fmt(pairs)} mUSDC (1:1)${cuNote}.`,
        sig,
      });

      void confirmSignatureOutcome(devnetConnection, sig, { timeoutMs: 45_000, pollMs: 800 })
        .then(({ outcome, error }) => {
          if (outcome === 'failed') {
            setNotice({
              kind: 'err',
              text: `On-chain confirm failed: ${error ?? 'rejected'}`,
              sig,
            });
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
            : 'Redeem pair failed.',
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
                {expiredUnresolvedCount} EXPIRED EXIT{expiredUnresolvedCount === 1 ? '' : 'S'} OPEN
              </span>
            )}
          </div>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-300">
            Burn matched <strong className="text-white">YES + NO</strong> outcome tokens directly
            for <strong className="text-[#14F195]">1:1 mUSDC</strong> collateral via{' '}
            <code className="text-cyan-200">client.ix.redeemPair</code>. Always valid{' '}
            <strong className="text-white">pre- and post-expiry</strong> — even on expired,
            unresolved markets where AMM <code className="text-slate-200">swap</code> reverts with{' '}
            <code className="text-rose-300">MarketExpired</code>.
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
              Select On-Chain Market ({rows.length} loaded · {fmt(totalRedeemable)} total pairs)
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
                  {loading ? 'Loading Devnet pm-AMM markets…' : 'No pm-AMM markets loaded'}
                </option>
              ) : (
                rows.map((r) => {
                  const tag = r.decoded.resolved
                    ? 'RESOLVED'
                    : r.decoded.isExpired
                      ? 'EXPIRED · EXIT OPEN'
                      : 'ACTIVE';
                  return (
                    <option key={r.publicKey.toBase58()} value={r.publicKey.toBase58()}>
                      [{tag}] {r.decoded.name} — {fmt(r.redeemablePairs)} pairs (TVL $
                      {r.decoded.poolValueUsdc.toFixed(0)})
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
                Pairs to Burn (1:1 mUSDC)
              </span>
              {selectedRow?.decoded.isExpired && !selectedRow.decoded.resolved && (
                <span className="font-bold text-amber-300">Swap locked · Redeem OK ✓</span>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="number"
                min="0.01"
                step="0.5"
                value={pairInput}
                onChange={(e) => setPairInput(e.target.value)}
                aria-label="Pair amount to redeem for mUSDC"
                className="w-28 rounded-xl border border-white/15 bg-[#080B14] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#00F0FF]/60"
              />
              <button
                type="button"
                disabled={Boolean(busyLabel)}
                onClick={() => void runRedeemPair(true)}
                title="Run simulateTransaction to measure exact Compute Units (CU)"
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 font-mono text-[11px] font-bold text-slate-100 transition hover:border-[#00F0FF]/60 hover:text-[#00F0FF] disabled:opacity-45"
              >
                <Cpu className="h-3.5 w-3.5" />
                Sim CU
              </button>
              <button
                type="button"
                disabled={
                  Boolean(busyLabel) ||
                  (!paperMode && (!selectedRow || selectedRow.redeemablePairs <= 0))
                }
                onClick={() => void runRedeemPair(false)}
                className="flex-1 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#14F195] px-3 py-2 font-mono text-[11px] font-extrabold text-[#050810] transition hover:brightness-110 disabled:opacity-40"
              >
                {busyLabel ? 'Working…' : 'Redeem 1:1'}
              </button>
            </div>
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
                  {cuTelemetry.units.toLocaleString()} CU · {cuTelemetry.at}
                </span>
              ) : (
                <span className="text-slate-400">Click &quot;Sim CU&quot; to measure</span>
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
