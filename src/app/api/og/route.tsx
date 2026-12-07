import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Blink card image endpoint.
 *
 *   /api/og?kind=pm-amm&market=<PDA>&cluster=devnet   -> the pm-AMM Blink card
 *   /api/og                                            -> generic terminal card
 *
 * Runtime note: this route must NOT be `edge`. On this deployment the Edge
 * bundle 500s for every variant (the Node route rendering the identical JSX
 * returns 200), and we need node:fs anyway to load the brand art and fonts as
 * LOCAL assets — no external fetch, which is also why it cannot be edge.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WIDTH = 1200;
const HEIGHT = 630;

/* Brand palette (README.txt) */
const BG = '#07070d';
const CYAN = '#00f0ff';
const MINT = '#14f195';
const TEXT = '#f8fafc';
const MUTED = '#94a3b8';
const RED = '#ff4d6d';

/**
 * Text zones from public/brand README. All copy stays left of x=620 so it never
 * collides with the glass card in the artwork.
 */
const ZONE = {
  logo: { x: 64, y: 56, size: 52 },
  brandX: 128,
  brandY: 64,
  brandSubY: 92,
  badge: { x: 64, y: 150, w: 106, h: 34 },
  question: { x: 64, y: 215, size: 40, lineGap: 50, maxWidth: 560 },
  yes: { x: 64, y: 400, size: 46 },
  no: { x: 390, y: 412, size: 30 },
  bar: { x: 64, y: 478, w: 496, h: 6 },
  tvl: { x: 64, y: 510, size: 22 },
  domain: { x: 64, y: 560, size: 16 },
} as const;

const QUESTION_MAX_CHARS = 62;

function assetPath(file: string) {
  return path.join(process.cwd(), 'public', 'brand', file);
}

/**
 * Read local brand assets once per instance and hand them to ImageResponse.
 *
 * Format matters: this satori build cannot decode WebP and throws
 * "u2 is not iterable" for any <img> whose source is WebP, while JPEG and PNG
 * decode fine. The WebP originals stay in public/brand for the browser; these
 * JPEG/PNG siblings exist only for the OG renderer.
 */
async function loadAssets() {
  const [bg, logo, bold, medium] = await Promise.all([
    readFile(assetPath('blink-bg-1200x630.jpg')),
    readFile(assetPath('logo-192-og.png')),
    readFile(assetPath('og-space-grotesk-700.ttf')),
    readFile(assetPath('og-space-grotesk-500.ttf')),
  ]);

  return {
    bg: `data:image/jpeg;base64,${bg.toString('base64')}`,
    logo: `data:image/png;base64,${logo.toString('base64')}`,
    // `weight` is typed as a literal union (100..900) and satori walks this
    // list at runtime, so the literals are kept exactly as declared.
    fonts: [
      {
        name: 'Space Grotesk',
        data: bold,
        weight: 700 as const,
        style: 'normal' as const,
      },
      {
        name: 'Space Grotesk',
        data: medium,
        weight: 500 as const,
        style: 'normal' as const,
      },
    ],
  };
}

/**
 * Greedy wrap that never exceeds 3 lines and never cuts a word in half.
 * Anything that will not fit in 3 lines ends with an ellipsis inside the
 * character budget (~62 chars), matching the README layout.
 */
function wrapQuestion(raw: string): string[] {
  const text = raw.replace(/\s+/g, ' ').trim();
  const budget = text.length > QUESTION_MAX_CHARS ? `${text.slice(0, QUESTION_MAX_CHARS - 1).trimEnd()}…` : text;

  const maxCharsPerLine = 26; // 40px bold within a 560px column
  const words = budget.split(' ');
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxCharsPerLine) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (lines.length === 3) break;
  }
  if (line && lines.length < 3) lines.push(line);

  if (lines.length === 3) {
    // If we ran out of room, make the truncation visible.
    const consumed = lines.join(' ').length;
    if (consumed < budget.length) {
      lines[2] = `${lines[2].replace(/[.,;:]$/, '').slice(0, maxCharsPerLine - 1)}…`;
    }
  }

  return lines.slice(0, 3);
}

async function fetchMarket(origin: string, market: string | null, cluster: string) {
  const query = new URLSearchParams({ cluster });
  if (market) query.set('market', market);
  // X gives a card image a short budget before it gives up and falls back to a
  // small summary card. A market lookup that waits on a slow RPC can outlast
  // that budget, which reads as "our og:image is broken". Bound it, and let the
  // caller fall back to the placeholder card.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${origin}/api/actions/pm-amm?${query.toString()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`action route returned ${res.status}`);
    return (await res.json()) as {
      title?: string;
      description?: string;
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Pull the numbers back out of the action description, so the card can never
 *  disagree with the Blink the user taps. */
function parseOdds(description: string) {
  const odds = description.match(/([\d.]+)%\s*YES\s*\/\s*([\d.]+)%\s*NO/);
  const tvl = description.match(/Pool TVL:\s*\$?([\d,.]+)\s*(\w+)/);
  return {
    yes: odds ? Number(odds[1]) : null,
    no: odds ? Number(odds[2]) : null,
    tvl: tvl ? tvl[1] : null,
    unit: tvl ? tvl[2] : null,
  };
}

/**
 * Render the card to an optimised PNG.
 *
 * ImageResponse's bundled resvg always deflates at the same level, which leaves
 * a 1200x630 card around 600 KB. Rendering the same element with satori and
 * re-encoding through `sharp` (already a dependency, and the same binary Vercel
 * uses for image optimisation) gives the identical layout at a fraction of the
 * bytes, and keeps the asset-resolution path identical.
 */
async function renderCard(
  element: React.ReactElement,
  fonts: Awaited<ReturnType<typeof loadAssets>>['fonts'],
  headers: Record<string, string>,
  // Icon renders are 240x240; cards are 1200x630.
  size: { width: number; height: number } = { width: WIDTH, height: HEIGHT }
): Promise<Response> {
  const { width, height } = size;
  try {
    const [{ default: satori }, { default: sharp }] = await Promise.all([
      import('satori'),
      import('sharp'),
    ]);

    const svg = await satori(element, {
      width,
      height,
      fonts: fonts.map((f) => ({
        name: f.name,
        data: f.data,
        weight: f.weight,
        style: f.style,
      })),
    });

    const png = await sharp(Buffer.from(svg))
      // NOTE: no dithering. Dithering doubles the entropy of the gradients and
      // pushes the file back toward 600 KB; at 256 colours without dither the
      // card is ~145 KB and the glows still band cleanly.
      .png({ compressionLevel: 9, effort: 10, palette: true, colours: 256, dither: 0 })
      .toBuffer();

    return new Response(png as BodyInit, {
      headers: { ...headers, 'Content-Type': 'image/png' },
    });
  } catch {
    // Fall back to ImageResponse so an image still renders even if the
    // optimiser is unavailable in a given runtime.
    return new ImageResponse(element, {
      width,
      height,
      fonts,
      headers,
    });
  }
}

function PmAmmCard({
  assets,
  host,
  cluster,
  question,
  yes,
  no,
  tvl,
  unit,
}: {
  assets: Awaited<ReturnType<typeof loadAssets>>;
  host: string;
  cluster: string;
  question: string[];
  yes: number;
  no: number;
  tvl: string | null;
  unit: string | null;
}) {
  const barFill = Math.max(0, Math.min(100, yes));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        backgroundColor: BG,
        fontFamily: 'Space Grotesk',
      }}
    >
      {/* satori needs a flex parent to resolve an <img>'s intrinsic size, so
          the absolute positioning lives on the wrapper, not the img. */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: WIDTH,
          height: HEIGHT,
          display: 'flex',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={assets.bg}
          alt=""
          width={WIDTH}
          height={HEIGHT}
          style={{ width: WIDTH, height: HEIGHT }}
        />
      </div>

      {/* Brand lockup */}
      <div
        style={{
          position: 'absolute',
          left: ZONE.logo.x,
          top: ZONE.logo.y,
          display: 'flex',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={assets.logo}
          alt=""
          width={ZONE.logo.size}
          height={ZONE.logo.size}
          style={{ width: ZONE.logo.size, height: ZONE.logo.size, display: 'block' }}
        />
      </div>

      <div
        style={{
          position: 'absolute',
          left: ZONE.brandX,
          top: ZONE.brandY,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 22,
            fontWeight: 700,
            color: TEXT,
            letterSpacing: '0.04em',
          }}
        >
          SOVEREIGN PREDICT
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 4,
            fontSize: 13,
            fontWeight: 500,
            color: MUTED,
            letterSpacing: '0.06em',
          }}
        >
          {`PM-AMM · SOLANA ${cluster.toUpperCase()}`}
        </div>
      </div>

      {/* DEVNET badge */}
      <div
        style={{
          position: 'absolute',
          left: ZONE.badge.x,
          top: ZONE.badge.y,
          width: ZONE.badge.w,
          height: ZONE.badge.h,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 999,
          border: `1.5px solid ${CYAN}`,
          backgroundColor: 'rgba(0,240,255,0.10)',
          color: CYAN,
          fontSize: 15,
          fontWeight: 700,
          letterSpacing: '0.14em',
        }}
      >
        {cluster.toUpperCase()}
      </div>

      {/* Market question. Every line is its own absolutely-positioned block so
          satori never has to reason about a multi-child text column. */}
      {question.map((line, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: ZONE.question.x,
            top: ZONE.question.y + i * ZONE.question.lineGap,
            width: ZONE.question.maxWidth,
            display: 'flex',
            fontSize: ZONE.question.size,
            fontWeight: 700,
            lineHeight: 1.15,
            color: TEXT,
          }}
        >
          {line}
        </div>
      ))}

      {/* YES / NO */}
      <div
        style={{
          position: 'absolute',
          left: ZONE.yes.x,
          top: ZONE.yes.y,
          display: 'flex',
          fontSize: ZONE.yes.size,
          fontWeight: 700,
          color: MINT,
        }}
      >
        {`${yes.toFixed(1)}% YES`}
      </div>
      <div
        style={{
          position: 'absolute',
          left: ZONE.no.x,
          top: ZONE.no.y,
          display: 'flex',
          fontSize: ZONE.no.size,
          fontWeight: 700,
          color: RED,
        }}
      >
        {`${no.toFixed(1)}% NO`}
      </div>

      {/* Odds bar: mint width = YES%, remainder red */}
      <div
        style={{
          position: 'absolute',
          left: ZONE.bar.x,
          top: ZONE.bar.y,
          width: ZONE.bar.w,
          height: ZONE.bar.h,
          display: 'flex',
          borderRadius: 3,
          backgroundColor: RED,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${barFill}%`,
            height: ZONE.bar.h,
            backgroundColor: MINT,
            borderRadius: 3,
          }}
        />
      </div>

      {/* Pool TVL */}
      <div
        style={{
          position: 'absolute',
          left: ZONE.tvl.x,
          top: ZONE.tvl.y,
          display: 'flex',
          fontSize: ZONE.tvl.size,
          fontWeight: 500,
          color: '#cbd5e1',
        }}
      >
        {tvl ? `Pool TVL  $${tvl} ${unit ?? ''}`.trim() : 'Pool TVL  —'}
      </div>

      {/* Real site domain, resolved per request */}
      <div
        style={{
          position: 'absolute',
          left: ZONE.domain.x,
          top: ZONE.domain.y,
          display: 'flex',
          fontSize: ZONE.domain.size,
          fontWeight: 500,
          color: MUTED,
        }}
      >
        {host}
      </div>
    </div>
  );
}

/**
 * Square Blink icon.
 *
 * This is what a Blink client actually fetches for `icon` (Blink clients expect
 * a square image; the 1200x630 card is what X/Telegram use as the preview), so
 * it must be small, square and instantly recognisable. The live odds stay in
 * the card and the action title/description.
 */
async function renderIcon() {
  // blink-icon-240.jpg is the pack's blink-icon-800.webp, pre-scaled and
  // converted because satori cannot decode WebP (see loadAssets).
  const [icon, bold] = await Promise.all([
    readFile(assetPath('blink-icon-240.jpg')),
    readFile(assetPath('og-space-grotesk-700.ttf')),
  ]);

  return renderCard(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          backgroundColor: BG,
        }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, display: 'flex' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`data:image/jpeg;base64,${icon.toString('base64')}`}
            alt=""
            width={240}
            height={240}
            style={{ width: 240, height: 240 }}
          />
        </div>

        {/* Small brand plate so the icon reads at 32px in a wallet feed */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            width: 240,
            height: 54,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(7,7,13,0.72)',
            color: TEXT,
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.14em',
          }}
        >
          SOVEREIGN
        </div>
      </div>
    ),
    [{ name: 'Space Grotesk', data: bold, weight: 700 as const, style: 'normal' as const }],
    {
      // Icons never change; let the CDN hold them for a day.
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, immutable',
    },
    { width: 240, height: 240 }
  );
}

/**
 * Host shown on the card. The card is only ever fetched by a browser hitting
 * the site, so the request knows the real host — including a custom domain
 * that no env var mentions. Fall back to the env-derived host, never to a
 * hardcoded one.
 */
function requestHost(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const raw = forwarded || req.headers.get('host') || req.nextUrl.host;
  return raw.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

function shortWallet(w: string) {
  return w.length > 12 ? `${w.slice(0, 4)}...${w.slice(-4)}` : w;
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const kind = params.get('kind');
  const origin = req.nextUrl.origin;

  // -------------------------------------------------------------- square icon
  if (kind === 'icon') {
    try {
      return await renderIcon();
    } catch {
      return new Response('Icon unavailable', { status: 503 });
    }
  }

  // ---------------------------------------------------------------- pm-AMM
  if (kind === 'pm-amm') {
    const cluster = params.get('cluster') === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
    const host = requestHost(req);

    // Assets are local, so this only fails if the brand pack is missing.
    let assets: Awaited<ReturnType<typeof loadAssets>>;
    try {
      assets = await loadAssets();
    } catch {
      return new Response('Card assets unavailable', { status: 503 });
    }

    try {
      const action = await fetchMarket(origin, params.get('market'), cluster);
      const odds = parseOdds(action.description ?? '');

      // Title carries the question plus "(xx.x% YES)"; strip the metric so the
      // card shows the question on its own.
      const rawTitle = (action.title ?? 'Sovereign Predict pm-AMM market').replace(
        /\s*\([^)]*%[^)]*\)\s*$/,
        ''
      );

      return await renderCard(
        <PmAmmCard
          assets={assets}
          host={host}
          cluster={cluster}
          question={wrapQuestion(rawTitle)}
          yes={odds.yes ?? 50}
          no={odds.no ?? 50}
          tvl={odds.tvl}
          unit={odds.unit}
        />,
        assets.fonts,
        {
          // Blink clients refetch these cards when a market moves; a short
          // cache keeps them fresh without hammering the RPC.
          'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=120',
        }
      );
    } catch {
      // The RPC may be unreachable (or the market may not exist yet). A Blink
      // card showing only artwork is useless, so render the layout with
      // neutral placeholders instead of failing.
      return await renderCard(
        <PmAmmCard
          assets={assets}
          host={host}
          cluster={cluster}
          question={wrapQuestion('Sovereign Predict pm-AMM market')}
          yes={50}
          no={50}
          tvl={null}
          unit={null}
        />,
        assets.fonts,
        { 'Cache-Control': 'public, max-age=0, s-maxage=10' }
      );
    }
  }

  // ------------------------------------------------------- generic terminal
  const ref = params.get('ref')?.trim() || '';

  const subtitle =
    params.get('subtitle') ||
    (ref
      ? `Invited by ${shortWallet(ref)} · Dual-Engine LMSR Binary & 0–100 Attention Markets on Solana`
      : 'Dual-Engine LMSR Binary & 0–100 Attention Index Markets on Solana');

  const genericHost = requestHost(req);

  // Satori needs the local fonts (ImageResponse's own font loading is what
  // 500s on Vercel), so the generic card renders through the same pipeline.
  let genericFonts: Awaited<ReturnType<typeof loadAssets>>['fonts'] | null = null;
  try {
    genericFonts = (await loadAssets()).fonts;
  } catch {
    genericFonts = null;
  }

  return renderCard(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '54px 64px',
          backgroundColor: BG,
          backgroundImage: 'linear-gradient(135deg, #07070D 0%, #0D0B1A 58%, #1B0E2E 100%)',
          color: TEXT,
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '10px 20px',
              borderRadius: '999px',
              border: '1px solid rgba(0,240,255,0.45)',
              backgroundColor: 'rgba(0,240,255,0.12)',
              color: CYAN,
              fontSize: '20px',
              fontWeight: 700,
              letterSpacing: '0.08em',
            }}
          >
            {ref ? `SOLANA BLINK · REF ${shortWallet(ref)}` : 'SOLANA BLINK · SOVEREIGN PREDICT'}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '10px 20px',
              borderRadius: '999px',
              border: '1px solid rgba(20,241,149,0.45)',
              backgroundColor: 'rgba(20,241,149,0.14)',
              color: MINT,
              fontSize: '20px',
              fontWeight: 700,
            }}
          >
            PM-AMM · LIVE ODDS
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              display: 'flex',
              fontSize: '68px',
              fontWeight: 800,
              lineHeight: 1.06,
              color: TEXT,
            }}
          >
            {'Sovereign Predict'}
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: '28px',
              color: '#CBD5E1',
              lineHeight: 1.35,
              maxWidth: '960px',
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.14)',
            paddingTop: '24px',
            fontSize: '22px',
            color: MUTED,
          }}
        >
          <span>{'Binary markets · Attention perps · pm-AMM'}</span>
          <span style={{ color: CYAN, fontWeight: 700 }}>{genericHost}</span>
        </div>
      </div>
    ),
    genericFonts ?? [],
    { 'Cache-Control': 'public, max-age=0, s-maxage=10' },
    { width: WIDTH, height: HEIGHT }
  );
}
