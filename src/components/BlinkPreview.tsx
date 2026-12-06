'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Self-hosted Blink preview.
 *
 * dial.to has been returning 503 DEPLOYMENT_PAUSED on its own root URL, which
 * made a working Blink look broken. This page renders the same thing a Blink
 * client renders — action metadata, the icon/card image, and the listed links
 * — straight from this origin, so the Blink can always be demonstrated.
 *
 * It is a preview only: it renders the action JSON and shows what each link
 * points at. It deliberately does not sign or send anything.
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
  error?: { message?: string };
  links?: { actions?: ActionLink[] };
};

function truncate(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function BlinkPreview({
  market,
  cluster,
}: {
  market: string | null;
  cluster: 'devnet' | 'mainnet-beta';
}) {
  const [payload, setPayload] = useState<ActionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);
  // Filled in after mount: reading window during SSR is what broke this page.
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const actionUrl = useMemo(() => {
    const params = new URLSearchParams({ cluster });
    if (market) params.set('market', market);
    return `${origin}/api/actions/pm-amm?${params.toString()}`;
  }, [market, cluster, origin]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/actions/pm-amm?${market ? `cluster=${cluster}&market=${encodeURIComponent(market)}` : `cluster=${cluster}`}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        // Action endpoints return `{ error: { message } }` for expected failures.
        const body = (await res.json().catch(() => null)) as ActionPayload | null;
        throw new Error(body?.error?.message || `HTTP ${res.status} from the action endpoint`);
      }
      setPayload((await res.json()) as ActionPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the action endpoint');
      setPayload(null);
    } finally {
      setLoading(false);
    }
  }, [market, cluster]);

  useEffect(() => {
    void load();
  }, [load]);

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };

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
        minHeight: '100vh',
        background: 'var(--sp-bg)',
        color: '#f8fafc',
        fontFamily: 'var(--sp-font-ui)',
        padding: '40px 20px 80px',
      }}
    >
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <a
          href="/"
          style={{ color: 'var(--sp-accent)', fontSize: 13, textDecoration: 'none', opacity: 0.85 }}
        >
          ← Back to terminal
        </a>

        <h1 style={{ fontSize: 26, fontWeight: 700, margin: '18px 0 6px' }}>
          Blink preview
        </h1>
        <p style={{ color: '#94a3b8', fontSize: 14, margin: '0 0 26px', lineHeight: 1.6 }}>
          This renders the pm-AMM Solana Action from this deployment, the same way a Blink
          client does. It stays up even when a third-party viewer is down.
        </p>

        {/* ------------------------------------------------ the Blink card itself */}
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
          ) : error ? (
            <div style={{ padding: 32 }}>
              <div style={{ color: '#ff4d6d', fontWeight: 700, fontSize: 15, marginBottom: 8 }}>
                The action endpoint did not return a payload
              </div>
              <p style={{ color: '#94a3b8', fontSize: 13, margin: 0, lineHeight: 1.6 }}>{error}</p>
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
              {/* square icon, as a Blink client shows it */}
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

              {/* the 1200x630 card, which is what link previews show */}
              <a
                href={`/api/og?kind=pm-amm&cluster=${cluster}${market ? `&market=${encodeURIComponent(market)}` : ''}`}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'block', borderTop: '1px solid var(--sp-border)' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/og?kind=pm-amm&cluster=${cluster}${market ? `&market=${encodeURIComponent(market)}` : ''}`}
                  alt="pm-AMM market card"
                  style={{ display: 'block', width: '100%', height: 'auto' }}
                />
              </a>

              {/* the buttons a wallet would render */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: 20,
                  borderTop: '1px solid var(--sp-border)',
                }}
              >
                {(payload.links?.actions ?? []).map((link, i) => (
                  <span
                    key={`${link.href}-${i}`}
                    title={link.parameters ? 'Needs an amount before a client can send it' : link.href}
                    style={{
                      padding: '10px 18px',
                      borderRadius: 999,
                      border: '1px solid rgba(0,240,255,0.45)',
                      background: 'rgba(0,240,255,0.10)',
                      color: payload.disabled ? '#64748b' : 'var(--sp-accent)',
                      fontSize: 13,
                      fontWeight: 600,
                      opacity: payload.disabled ? 0.7 : 1,
                      cursor: 'default',
                    }}
                  >
                    {link.label}
                    {link.parameters?.length ? ' …' : ''}
                  </span>
                ))}
              </div>

              {payload.disabled ? (
                <div
                  style={{
                    padding: '12px 20px',
                    borderTop: '1px solid var(--sp-border)',
                    color: '#fbbf24',
                    fontSize: 12,
                  }}
                >
                  This action currently reports itself as disabled. The buttons above are the
                  ones a client would grey out.
                </div>
              ) : null}
            </>
          ) : null}
        </section>

        {/* --------------------------------------------------------- shareable URLs */}
        <h2 style={{ fontSize: 14, fontWeight: 700, margin: '30px 0 10px', color: '#94a3b8' }}>
          Shareable links
        </h2>
        <div style={{ display: 'grid', gap: 10 }}>
          {[
            { key: 'action', label: 'Action endpoint (what a Blink client fetches)', value: actionUrl },
            {
              key: 'solana',
              label: 'solana-action: URI (paste into a Blink-aware wallet)',
              value: `solana-action:${actionUrl}`,
            },
            { key: 'viewer', label: 'This preview page', value: `${origin}/blink${market ? `?market=${encodeURIComponent(market)}&cluster=${cluster}` : `?cluster=${cluster}`}` },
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
          Preview only — nothing here signs or sends a transaction. Live trading happens in a
          Blink-aware wallet, or in the terminal at{' '}
          <a href="/" style={{ color: 'var(--sp-accent)' }}>
            /
          </a>
          . Market shown: {market ? truncate(market, 20) : 'auto-selected (first open market)'}.
        </p>
      </div>
    </main>
  );
}
