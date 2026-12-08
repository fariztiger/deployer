'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { useConnection } from '@solana/wallet-adapter-react';
import { Transaction } from '@solana/web3.js';

/**
 * Self-hosted Blink viewer that actually trades.
 *
 * dial.to has been returning 503 DEPLOYMENT_PAUSED on its own root URL, so the
 * convenient viewer is unavailable. More importantly a preview that cannot be
 * clicked is not a demo of a Blink — a Blink is a POST that returns a
 * transaction you sign.
 *
 * This does exactly what a Blink client does, in order:
 *   1. GET the action endpoint for metadata + links
 *   2. connect a wallet (whatever the terminal already supports)
 *   3. POST { account } to the chosen link's href
 *   4. let the wallet sign the returned transaction
 *   5. send it and report the signature
 *
 * The {amount} links need an input, which is how a Blink client handles
 * `parameters`; every other link is one click.
 */

type ActionLink = {
  type: string;
  label: string;
  href: string;
  parameters?: { name: string; label?: string; required?: boolean; type?: string }[];
};

type ActionPayload = {
  type?: string;
  icon?: string;
  title?: string;
  description?: string;
  label?: string;
  disabled?: boolean;
  error?: { message?: string } | string;
  links?: { actions?: ActionLink[] };
};

type Status =
  | { kind: 'idle' }
  | { kind: 'building'; label: string }
  | { kind: 'signing'; label: string }
  | { kind: 'sending'; label: string }
  | { kind: 'done'; label: string; signature: string }
  | { kind: 'error'; label: string; message: string };

function truncate(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function errorText(payload: ActionPayload | null): string | null {
  if (!payload?.error) return null;
  return typeof payload.error === 'string' ? payload.error : payload.error.message ?? 'Unknown error';
}

export function BlinkPreview({
  market,
  cluster,
  embedded = false,
}: {
  market: string | null;
  cluster: 'devnet' | 'mainnet-beta';
  embedded?: boolean;
}) {
  const { publicKey, connected, connect, wallets, select, signTransaction } = useWallet();
  const { setVisible } = useWalletModal();
  const { connection } = useConnection();

  const [payload, setPayload] = useState<ActionPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [copied, setCopied] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  // Only the custom-amount link needs this, and only that link uses it.
  const [customAmount, setCustomAmount] = useState('10');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const query = market ? `cluster=${cluster}&market=${encodeURIComponent(market)}` : `cluster=${cluster}`;

  const actionUrl = useMemo(() => `${origin}/api/actions/pm-amm?${query}`, [origin, query]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/actions/pm-amm?${query}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const body = (await res.json().catch(() => null)) as ActionPayload | null;
      if (!res.ok) throw new Error(errorText(body) || `HTTP ${res.status} from the action endpoint`);
      setPayload(body);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not reach the action endpoint');
      setPayload(null);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  const connectWallet = useCallback(async () => {
    const wallet = wallets.find((w) => w.readyState === 'Installed' || w.readyState === 'Loadable');
    if (!wallet) {
      setVisible(true);
      return;
    }
    select(wallet.adapter.name);
    try {
      await connect();
    } catch {
      // The modal is the honest fallback; the wallet may reject silently.
      setVisible(true);
    }
  }, [wallets, select, connect, setVisible]);

  const run = useCallback(
    async (link: ActionLink) => {
      if (!publicKey || !signTransaction) {
        await connectWallet();
        return;
      }

      setStatus({ kind: 'building', label: link.label });
      try {
        // A Blink client fills {amount} from its own input before POSTing.
        const href = link.parameters?.length
          ? link.href.replace('{amount}', encodeURIComponent(customAmount))
          : link.href;

        const res = await fetch(href, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ account: publicKey.toBase58() }),
        });

        const body = (await res.json().catch(() => null)) as
          | { transaction?: string; message?: string; error?: { message?: string } | string }
          | null;

        if (!res.ok || !body?.transaction) {
          throw new Error(errorText(body as ActionPayload) || `HTTP ${res.status} from the action endpoint`);
        }

        setStatus({ kind: 'signing', label: link.label });
        const tx = Transaction.from(Buffer.from(body.transaction, 'base64'));
        const signed = await signTransaction(tx);

        setStatus({ kind: 'sending', label: link.label });
        const signature = await connection.sendRawTransaction(signed.serialize(), {
          skipPreflight: false,
          maxRetries: 3,
        });

        setStatus({ kind: 'done', label: link.label, signature });
      } catch (err) {
        setStatus({
          kind: 'error',
          label: link.label,
          message: err instanceof Error ? err.message : 'Transaction failed',
        });
      }
    },
    [publicKey, signTransaction, connectWallet, customAmount, connection]
  );

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };

  const busy = status.kind === 'building' || status.kind === 'signing' || status.kind === 'sending';
  const cardSrc = `/api/og?kind=pm-amm&cluster=${cluster}${market ? `&market=${encodeURIComponent(market)}` : ''}`;

  const field: React.CSSProperties = {
    width: '100%',
    padding: '11px 14px',
    borderRadius: 10,
    border: '1px solid var(--sp-border)',
    background: 'rgba(7,7,13,0.65)',
    color: '#f8fafc',
    fontFamily: 'var(--sp-font-ui)',
    fontSize: 13,
  };

  return (
    <main
      style={{
        minHeight: embedded ? undefined : '100vh',
        background: embedded ? 'transparent' : 'var(--sp-bg)',
        color: '#f8fafc',
        fontFamily: 'var(--sp-font-ui)',
        padding: embedded ? 0 : '40px 20px 80px',
      }}
    >
      <div style={{ maxWidth: embedded ? 'none' : 760, margin: '0 auto' }}>
        {!embedded && <>
          <a href="/" style={{ color: 'var(--sp-accent)', fontSize: 13, textDecoration: 'none', opacity: 0.85 }}>← Back to terminal</a>
          <h1 style={{ fontSize: 26, fontWeight: 700, margin: '18px 0 6px' }}>Blink</h1>
          <p style={{ color: '#94a3b8', fontSize: 14, margin: '0 0 22px', lineHeight: 1.6 }}>A working Blink: pick a size, sign in your wallet, trade. This is the same GET-then-POST flow a Blink client runs.</p>
        </>}

        {/* ------------------------------------------------------- wallet status */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 16,
            padding: '10px 14px',
            borderRadius: 10,
            border: '1px solid var(--sp-border)',
            background: 'rgba(255,255,255,0.03)',
            fontSize: 12,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 99,
              background: connected ? 'var(--sp-positive)' : '#64748b',
              flexShrink: 0,
            }}
          />
          <span style={{ color: '#cbd5e1', flex: 1, minWidth: 0 }}>
            {connected && publicKey
              ? `Connected · ${truncate(publicKey.toBase58(), 8)} · ${cluster === 'devnet' ? 'Devnet' : 'Mainnet'}`
              : 'No wallet connected yet'}
          </span>
          <button
            onClick={() => (connected ? setVisible(true) : void connectWallet())}
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              border: '1px solid var(--sp-accent)',
              background: connected ? 'transparent' : 'rgba(0,240,255,0.12)',
              color: 'var(--sp-accent)',
              fontFamily: 'inherit',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {connected ? 'Change' : 'Connect wallet'}
          </button>
        </div>

        {/* ------------------------------------------------------------- the Blink */}
        <section
          style={{
            borderRadius: 'var(--sp-radius)',
            border: '1px solid var(--sp-border)',
            background: 'var(--sp-surface)',
            backdropFilter: 'blur(var(--sp-blur))',
            overflow: 'hidden',
          }}
        >
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontSize: 14 }}>
              Loading action…
            </div>
          ) : loadError ? (
            <div style={{ padding: 32 }}>
              <div style={{ color: '#ff4d6d', fontWeight: 700, fontSize: 15, marginBottom: 8 }}>
                The action endpoint did not return a payload
              </div>
              <p style={{ color: '#94a3b8', fontSize: 13, margin: 0, lineHeight: 1.6 }}>{loadError}</p>
              <button
                onClick={() => void load()}
                style={{
                  marginTop: 18,
                  padding: '9px 18px',
                  borderRadius: 999,
                  border: '1px solid var(--sp-accent)',
                  background: 'transparent',
                  color: 'var(--sp-accent)',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Retry
              </button>
            </div>
          ) : payload ? (
            <>
              <div style={{ display: 'flex', gap: 18, padding: 20, alignItems: 'flex-start' }}>
                {payload.icon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={payload.icon}
                    alt=""
                    width={96}
                    height={96}
                    style={{
                      width: 96,
                      height: 96,
                      borderRadius: 14,
                      border: '1px solid var(--sp-border)',
                      objectFit: 'cover',
                      flexShrink: 0,
                    }}
                  />
                ) : null}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.35 }}>
                    {payload.title || 'Untitled action'}
                  </div>
                  <div style={{ color: '#cbd5e1', fontSize: 13, marginTop: 7, lineHeight: 1.55 }}>
                    {payload.description || 'No description'}
                  </div>
                </div>
              </div>

              <a href={cardSrc} target="_blank" rel="noreferrer" style={{ display: 'block', borderTop: '1px solid var(--sp-border)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cardSrc} alt="pm-AMM market card" style={{ display: 'block', width: '100%', height: 'auto' }} />
              </a>

              {/* ------------------------------------------------------- buttons */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: 20, borderTop: '1px solid var(--sp-border)' }}>
                {(payload.links?.actions ?? []).map((link, i) => {
                  const needsAmount = Boolean(link.parameters?.length);
                  const mine = status.kind !== 'idle' && 'label' in status && status.label === link.label;
                  const active = mine && busy;
                  return (
                    <div key={`${link.href}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        onClick={() => void run(link)}
                        disabled={busy || payload.disabled}
                        style={{
                          padding: '10px 18px',
                          borderRadius: 999,
                          border: '1px solid rgba(0,240,255,0.45)',
                          background: active ? 'rgba(0,240,255,0.22)' : 'rgba(0,240,255,0.10)',
                          color: payload.disabled ? '#64748b' : 'var(--sp-accent)',
                          fontSize: 13,
                          fontWeight: 600,
                          fontFamily: 'inherit',
                          cursor: busy || payload.disabled ? 'not-allowed' : 'pointer',
                          opacity: busy && !active ? 0.5 : 1,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {active ? (status.kind === 'building' ? 'Building…' : status.kind === 'signing' ? 'Sign in wallet…' : 'Sending…') : link.label}
                      </button>
                      {needsAmount ? (
                        <input
                          type="number"
                          min={1}
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                          aria-label="Amount in mUSDC"
                          style={{
                            width: 74,
                            padding: '10px 10px',
                            borderRadius: 999,
                            border: '1px solid var(--sp-border)',
                            background: 'rgba(7,7,13,0.65)',
                            color: '#f8fafc',
                            fontFamily: 'inherit',
                            fontSize: 13,
                          }}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {payload.disabled ? (
                <div style={{ padding: '12px 20px', borderTop: '1px solid var(--sp-border)', color: '#fbbf24', fontSize: 12 }}>
                  The action reports itself as disabled, so the buttons are off. Reason is above.
                </div>
              ) : null}

              {/* ------------------------------------------------------- result */}
              {status.kind === 'done' ? (
                <div style={{ padding: '14px 20px', borderTop: '1px solid var(--sp-border)', background: 'rgba(20,241,149,0.08)', fontSize: 12 }}>
                  <div style={{ color: 'var(--sp-positive)', fontWeight: 700, marginBottom: 5 }}>
                    Sent · {status.label}
                  </div>
                  <a
                    href={
                      cluster === 'devnet'
                        ? `https://explorer.solana.com/tx/${status.signature}?cluster=devnet`
                        : `https://explorer.solana.com/tx/${status.signature}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: 'var(--sp-accent)', wordBreak: 'break-all' }}
                  >
                    {status.signature}
                  </a>
                </div>
              ) : null}

              {status.kind === 'error' ? (
                <div style={{ padding: '14px 20px', borderTop: '1px solid var(--sp-border)', background: 'rgba(255,77,109,0.08)', fontSize: 12 }}>
                  <div style={{ color: '#ff4d6d', fontWeight: 700, marginBottom: 5 }}>
                    Failed · {status.label}
                  </div>
                  <div style={{ color: '#cbd5e1', lineHeight: 1.6 }}>{status.message}</div>
                </div>
              ) : null}
            </>
          ) : null}
        </section>

        {!embedded && <>
        {/* ------------------------------------------------------- shareable links */}
        <h2 style={{ fontSize: 14, fontWeight: 700, margin: '30px 0 10px', color: '#94a3b8' }}>Shareable links</h2>
        <div style={{ display: 'grid', gap: 10 }}>
          {[
            { key: 'action', label: 'Action endpoint (what a Blink client fetches)', value: actionUrl },
            { key: 'solana', label: 'solana-action: URI (paste into a Blink-aware wallet)', value: `solana-action:${actionUrl}` },
            {
              key: 'viewer',
              label: 'This page',
              value: `${origin}/blink${market ? `?market=${encodeURIComponent(market)}&cluster=${cluster}` : `?cluster=${cluster}`}`,
            },
          ].map((row) => (
            <div key={row.key}>
              <div style={{ color: '#64748b', fontSize: 11, marginBottom: 5 }}>{row.label}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input readOnly value={row.value} style={field} onFocus={(e) => e.currentTarget.select()} />
                <button
                  onClick={() => void copy(row.value, row.key)}
                  style={{
                    flexShrink: 0,
                    padding: '0 16px',
                    borderRadius: 10,
                    border: '1px solid var(--sp-border)',
                    background: copied === row.key ? 'rgba(20,241,149,0.14)' : 'rgba(255,255,255,0.05)',
                    color: copied === row.key ? 'var(--sp-positive)' : '#cbd5e1',
                    fontFamily: 'inherit',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {copied === row.key ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          ))}
        </div>

        <p style={{ color: '#475569', fontSize: 11, marginTop: 26, lineHeight: 1.7 }}>
          Market: {market ? truncate(market, 20) : 'auto-selected (first open market)'}. Transactions are
          built by this deployment&apos;s action endpoint and signed in your own wallet — nothing is
          signed or sent on your behalf.
        </p>
        </>}
      </div>
    </main>
  );
}
