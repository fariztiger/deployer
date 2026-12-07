'use client';

import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Coffee, Copy, ExternalLink, Sparkles, X } from 'lucide-react';
import { FOUNDER_COFFEE_WALLET } from '@/lib/constants';
import { scannerAccount } from '@/lib/explorer';

const PRESET_AMOUNTS = ['0.05', '0.1', '0.25', '1'] as const;

interface BuyCoffeeModalProps {
  open: boolean;
  onClose: () => void;
  appName?: string;
  subtitle?: string;
}

export function BuyCoffeeModal({
  open,
  onClose,
  appName = 'Sovereign Predict',
  subtitle = 'Fuel Sovereign Predict development & free on-chain signals',
}: BuyCoffeeModalProps) {
  const [amount, setAmount] = useState<string>('0.1');
  const [note, setNote] = useState<string>(`Coffee for ${appName}`);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const numericAmount = useMemo(() => {
    const n = Number(amount);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amount]);

  const displayAmount = useMemo(() => {
    if (numericAmount <= 0) return '0';
    return String(Number(numericAmount.toFixed(4)));
  }, [numericAmount]);

  const solanaPayUri = useMemo(() => {
    const params = new URLSearchParams();
    if (numericAmount > 0) params.set('amount', displayAmount);
    params.set('label', `${appName} Founder`);
    const trimmed = note.trim();
    if (trimmed) {
      params.set('message', trimmed.slice(0, 120));
      params.set('memo', trimmed.slice(0, 80));
    }
    return `solana:${FOUNDER_COFFEE_WALLET}?${params.toString()}`;
  }, [numericAmount, displayAmount, appName, note]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    QRCode.toDataURL(solanaPayUri, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#07070d', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl('');
      });
    return () => {
      alive = false;
    };
  }, [open, solanaPayUri]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(FOUNDER_COFFEE_WALLET);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const scanHref = scannerAccount(FOUNDER_COFFEE_WALLET, 'mainnet-beta');

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="buy-coffee-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[560px] rounded-2xl border border-amber-500/40 bg-[#0B0E18] p-5 shadow-[0_0_60px_rgba(245,158,11,0.14)] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="buy-coffee-title"
                  className="text-base font-bold tracking-tight text-white"
                >
                  Buy Me a Coffee (Solana)
                </h2>
                <span className="rounded-md border border-[#14F195]/35 bg-[#14F195]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#14F195]">
                  Mainnet
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-400 transition hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body — 2 Columns matching sovereign-screener layout */}
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-[192px_1fr]">
          {/* Left: Solana Pay QR */}
          <div className="flex flex-col items-center">
            <div className="flex h-[184px] w-[184px] items-center justify-center overflow-hidden rounded-xl bg-white p-2 shadow-inner">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Solana Pay QR for ${displayAmount} SOL`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="font-mono text-[10px] text-slate-500">Generating QR…</div>
              )}
            </div>
            <p className="mt-2.5 text-center text-[11px] leading-snug text-slate-400">
              Scan with Phantom · Solflare · Backpack
            </p>
            <p className="mt-1 text-center font-mono text-[9px] text-amber-300/80">
              Direct Solana Mainnet transfer
            </p>
          </div>

          {/* Right: Controls */}
          <div className="flex flex-col gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-300">
                Select Tip Amount (SOL)
              </label>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {PRESET_AMOUNTS.map((preset) => {
                  const active = amount === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(preset)}
                      className={`rounded-lg border px-2 py-1.5 font-mono text-[11px] font-semibold transition ${
                        active
                          ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {preset} SOL
                    </button>
                  );
                })}
              </div>
              <input
                type="number"
                min="0.001"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-label="Custom SOL tip amount"
                className="mt-2 w-full rounded-lg border border-white/15 bg-[#121626] px-3 py-2 font-mono text-xs text-white outline-none transition focus:border-amber-400/70"
              />
            </div>

            <div>
              <label
                htmlFor="coffee-note-input"
                className="block text-[11px] font-medium text-slate-300"
              >
                Optional Note
              </label>
              <input
                id="coffee-note-input"
                type="text"
                maxLength={120}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={`Coffee for ${appName}`}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#121626] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition focus:border-[#00F0FF]/60"
              />
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-300">
                Solana Recipient Address
              </span>
              <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-white/10 bg-[#080B14] px-2.5 py-2">
                <code className="min-w-0 flex-1 break-all font-mono text-[10px] leading-tight text-[#14F195]">
                  {FOUNDER_COFFEE_WALLET}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/15 bg-white/[0.06] px-2 py-1 font-mono text-[10px] font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-[#14F195]" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* CTA Buttons */}
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <a
                href={solanaPayUri}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00D2FF] via-[#8B5CF6] to-[#14F195] px-3.5 py-2.5 text-xs font-bold text-[#050810] shadow-[0_0_24px_rgba(0,210,255,0.25)] transition hover:brightness-110 active:scale-[0.99]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Open Solana Wallet ({displayAmount} SOL)
              </a>
              <a
                href={scanHref}
                target="_blank"
                rel="noreferrer"
                title="Verify founder wallet on Sovereign Scan (Mainnet)"
                className="inline-flex items-center gap-1 rounded-xl border border-[#00F0FF]/35 bg-[#00F0FF]/10 px-3 py-2.5 font-mono text-[11px] font-semibold text-[#00F0FF] transition hover:bg-[#00F0FF]/20"
              >
                Sovereign Scan
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
