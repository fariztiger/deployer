import type { Metadata } from 'next';
import './globals.css';
import { SolanaWalletProvider } from '@/components/WalletProvider';
import { ToastProvider } from '@/components/ToastProvider';
import { SplashGate } from '@/components/SplashGate';
import { getSiteOrigin } from '@/lib/siteOrigin';

// Shared resolver — a hardcoded fallback here is how page metadata ended up
// pointing at a different deployment than the one serving the request.
const SITE_URL = getSiteOrigin();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Sovereign Protocol — Discovery-to-Execution Prediction & Mindshare Terminal',
  description:
    'Institutional-grade Solana trading terminal unifying Pump.fun signal screening, Smart-Money Co-Buy/Cabal detection, $PREDICT pm-AMM binary markets, and 0–100 Mindshare Perpetuals with Shielded execution.',
  icons: {
    icon: [
      { url: '/brand/favicon.ico', sizes: 'any' },
      { url: '/brand/favicon-64.png', type: 'image/png', sizes: '64x64' },
      { url: '/brand/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: '/brand/favicon.ico',
    apple: '/brand/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Sovereign Protocol — Prediction & Mindshare Trading Terminal',
    description:
      'Screener → Exit Plan → Shock Test → On-Chain $PREDICT pm-AMM & Shielded Mindshare Perps on Solana.',
    url: SITE_URL,
    siteName: 'Sovereign Protocol',
    images: [
      {
        url: '/api/og',
        width: 1200,
        height: 630,
        alt: 'Sovereign Protocol Solana Trading Terminal',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sovereign Protocol — Solana Prediction & Mindshare Terminal',
    description:
      'Live Screener, Co-Buy/Cabal Detector, Exit Plan + Shock Test, and $PREDICT pm-AMM on Solana.',
    images: ['/api/og'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" data-sp-surface="full-clay">
      <head>
        {/*
          Runs before first paint: a returning visitor in the same tab gets no
          splash at all (no flash), and JS errors cannot leave the splash stuck.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              // 1) Skip for returning visitors, and for judge deep links so the
              //    ?judge= param is never delayed. Query string untouched.
              // 2) Hard 4s watchdog, started before React exists: the splash can
              //    never outlive the budget even if hydration is slow or the
              //    bundle errors out entirely. SplashGate clears this timer when
              //    it dismisses normally.
              'try{if(sessionStorage.getItem("sp_splash_seen")||/[?&]judge=/.test(location.search)){document.documentElement.classList.add("splash-seen")}else{window.__spSplashWatchdog=setTimeout(function(){var n=document.getElementById("splash");if(!n)return;var f=document.getElementById("splash-fill");if(f)f.style.setProperty("--p","1");var t=document.getElementById("splash-status");if(t)t.textContent="READY";try{sessionStorage.setItem("sp_splash_seen","1")}catch(e){}document.documentElement.classList.add("splash-seen");n.classList.add("is-hiding");setTimeout(function(){document.body.classList.remove("splash-lock");if(n.parentNode)n.parentNode.removeChild(n)},400)},3500)}}catch(e){}',
          }}
        />
        <link
          rel="preload"
          as="image"
          href="/brand/splash-mobile.webp"
          media="(max-width: 767px)"
        />
        <link
          rel="preload"
          as="image"
          href="/brand/splash-desktop.webp"
          media="(min-width: 768px)"
        />
        <link rel="preload" as="image" href="/brand/logo-192.webp" />
        <noscript>
          <style>{'#splash{display:none}'}</style>
        </noscript>
      </head>
      <body className="sp-hex-bg text-slate-100 antialiased selection:bg-[#00F0FF]/30 selection:text-white">
        {/*
          Server-rendered so it paints with the first byte of HTML — no JS, no
          hydration, no Next <Image>. Plain <picture>/<img> on purpose.
        */}
        <div id="splash" aria-hidden="true">
          <picture>
            <source media="(max-width: 767px)" srcSet="/brand/splash-mobile.webp" />
            <img
              src="/brand/splash-desktop.webp"
              alt=""
              width={1920}
              height={1080}
              fetchPriority="high"
              decoding="async"
              className="splash-bg"
            />
          </picture>
          <div className="splash-group">
            <img
              src="/brand/logo-192.webp"
              alt=""
              width={192}
              height={192}
              className="splash-logo"
              fetchPriority="high"
            />
            <div className="splash-title">SOVEREIGN PREDICT</div>
            <div className="splash-tag">PREDICTION &amp; ATTENTION MARKET</div>
            <div className="splash-bar">
              <i id="splash-fill" />
            </div>
            <div className="splash-status" id="splash-status">
              INITIALIZING…
            </div>
          </div>
        </div>
        <SplashGate />
        <SolanaWalletProvider>
          <ToastProvider>{children}</ToastProvider>
        </SolanaWalletProvider>
      </body>
    </html>
  );
}
