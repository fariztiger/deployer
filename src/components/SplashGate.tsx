'use client';

/**
 * SplashGate — drives the server-rendered #splash overlay and decides when to
 * dismiss it.
 *
 * Rules (do not relax):
 *  - The splash is painted by the server. This component never creates it, so a
 *    slow or broken bundle can never leave a white/blank screen.
 *  - READY is driven by REAL signals, never a fixed timer:
 *      0.30  React hydrated
 *      0.60  ExecutionModeProvider mounted
 *      0.85  first pm-AMM pool snapshot (resolved OR failed)
 *      1.00  ready -> fade -> unmount
 *  - Never waits for a wallet connection (this app never auto-connects) and
 *    never waits for optional feeds (Pump.fun, Polymarket, alerts).
 *  - MIN 600 ms so it cannot flash; MAX 4000 ms so a dead RPC cannot trap you.
 */

import { useEffect } from 'react';
import {
  fetchPmAmmPools,
  loadPmAmmPools,
  pmAmmPoolsFetchedAt,
  subscribePmAmmPools,
} from '@/lib/pmAmmStore';

const MIN_VISIBLE_MS = 600;
const MAX_VISIBLE_MS = 4000;
const FADE_MS = 350;
const HOLD_AT_100_MS = 150;
const SESSION_KEY = 'sp_splash_seen';
/** Other modules may dispatch this once their first load attempt settles. */
const READY_EVENT = 'sp:ready';

const STAGE = {
  HYDRATED: 0.3,
  PROVIDER: 0.6,
  MARKETS: 0.85,
  READY: 1,
} as const;

export function SplashGate() {
  useEffect(() => {
    const root = document.documentElement;
    const node = document.getElementById('splash');

    // Already dismissed this session — the inline head script added the class,
    // so it never painted. Nothing to drive. Also covers client-side navigation
    // inside the app, which must not replay the splash.
    if (!node || root.classList.contains('splash-seen')) return;

    const fill = document.getElementById('splash-fill');
    const status = document.getElementById('splash-status');

    let target = 0.04; // furthest stage we are allowed to show
    let shown = 0.04; // furthest we have actually painted (monotonic)
    let finished = false;
    let mounted = true;
    let minElapsed = false;

    const timers: number[] = [];
    const after = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (mounted) fn();
      }, ms);
      timers.push(id);
      return id;
    };

    document.body.classList.add('splash-lock');

    const paint = () => {
      if (target > shown) shown = target;
      fill?.style.setProperty('--p', shown.toFixed(3));
    };

    const setStatus = (text: string) => {
      if (status) status.textContent = text;
    };

    /** Advance to at least `value`; never regresses. */
    const stage = (value: number, text?: string) => {
      if (finished) return;
      if (value > target) target = value;
      paint();
      if (text) setStatus(text);
    };

    paint();

    // ------------------------------------------------------------- dismissal
    const dismiss = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(creep);
      window.clearInterval(watch);
      // Stop the pre-React 4s watchdog from firing on top of this fade.
      const watchdog = (window as unknown as { __spSplashWatchdog?: number })
        .__spSplashWatchdog;
      if (watchdog) window.clearTimeout(watchdog);

      stage(STAGE.READY, 'READY');

      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // private mode / storage disabled — splash shows again next time
      }
      root.classList.add('splash-seen');

      after(() => {
        node.classList.add('is-hiding');
        after(() => {
          document.body.classList.remove('splash-lock');
          node.remove();
          // The splash had no focusable elements, but drop any residual focus
          // so keyboard users continue from the top of the real app.
          if (document.activeElement instanceof HTMLElement) {
            const el = document.activeElement;
            el.blur();
            void el;
          }
        }, FADE_MS);
      }, HOLD_AT_100_MS);
    };

    // ------------------------------------------------------- stage 0.85 signal
    const markMarkets = () => stage(STAGE.MARKETS, 'LOADING MARKETS…');

    // --------------------------------------------------------------- watchers
    // Dismiss once the market stage is reached AND the minimum time has passed.
    const watch = window.setInterval(() => {
      if (finished) return;
      if (minElapsed && shown >= STAGE.MARKETS) dismiss();
    }, 80);

    // Between stages, ease toward (next stage - 0.05) so the bar always looks
    // alive but can never arrive early. Never animates width/height.
    const creep = window.setInterval(() => {
      if (finished) return;
      const ceiling =
        target >= STAGE.MARKETS
          ? 0.95
          : target >= STAGE.PROVIDER
            ? STAGE.MARKETS - 0.05
            : target >= STAGE.HYDRATED
              ? STAGE.PROVIDER - 0.05
              : STAGE.HYDRATED - 0.05;
      if (shown < ceiling) {
        shown += (ceiling - shown) * 0.12;
        paint();
      }
    }, 120);

    // ---------------------------------------------------------------- stages
    // 0.30 — this effect only runs once React has hydrated.
    stage(STAGE.HYDRATED, 'STARTING…');

    // 0.60 — ExecutionModeProvider wraps children of SolanaWalletProvider, so by
    // the next frame it has mounted alongside this gate.
    after(() => stage(STAGE.PROVIDER, 'CONNECTING DEVNET…'), 60);

    // 0.85 — first pm-AMM pool snapshot, resolved OR failed.
    let unsubscribe: (() => void) | null = null;
    if (loadPmAmmPools().length > 0 && pmAmmPoolsFetchedAt() > 0) {
      markMarkets();
    } else {
      unsubscribe = subscribePmAmmPools(markMarkets);
      // The arena starts its own scan; this reuses the in-flight promise so it
      // cannot double-spend RPC budget.
      void fetchPmAmmPools()
        .then(markMarkets)
        .catch(markMarkets);
    }

    const onReadyEvent = () => {
      markMarkets();
      if (minElapsed) dismiss();
      else stage(STAGE.READY, 'READY');
    };
    window.addEventListener(READY_EVENT, onReadyEvent);

    // Both gates are measured from NAVIGATION START, not from this effect.
    // performance.now() is already relative to navigation start, so a late
    // hydration cannot push the ceiling out. Without this the 4 s cap became
    // ~5.7 s whenever the RPC stalled the initial bundle work.
    const elapsed = performance.now();

    // MIN: never disappear before the minimum visible time.
    after(() => {
      minElapsed = true;
      if (shown >= STAGE.MARKETS) dismiss();
    }, Math.max(0, MIN_VISIBLE_MS - elapsed));

    // MAX: a slow or dead RPC must never trap the user. The hold and fade are
    // inside the budget, so the node is gone by 4 s, not fading at 4 s.
    after(
      dismiss,
      Math.max(0, MAX_VISIBLE_MS - HOLD_AT_100_MS - FADE_MS - elapsed)
    );

    return () => {
      mounted = false;
      window.clearInterval(creep);
      window.clearInterval(watch);
      timers.forEach((id) => window.clearTimeout(id));
      unsubscribe?.();
      window.removeEventListener(READY_EVENT, onReadyEvent);
      // Strict Mode runs this effect twice. Only release the scroll lock when
      // tearing down without having dismissed; the remount re-adds it.
      if (!finished) document.body.classList.remove('splash-lock');
    };
    // Mount-once: the splash lifecycle must not restart on re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

export default SplashGate;
