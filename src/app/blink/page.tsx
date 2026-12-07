import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { BlinkPreview } from '@/components/BlinkPreview';

/**
 * X (Twitter) renders a posted link as a `summary_large_image` card: one image,
 * a title, and the domain. It has no concept of an interactive card that runs
 * a transaction inline — that is not something this app can change.
 *
 * So the card is made as useful as it can be: the pm-AMM market card instead of
 * the generic site card, and a title that says what clicking does. The actual
 * trading happens on the page one click away.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ market?: string; cluster?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const market = params.market?.trim();
  const cluster = params.cluster === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';

  // Absolute, from the request that is actually serving this page. X requires an
  // absolute image URL, and building it from the request means a custom domain
  // works without touching any config.
  const headerList = await headers();
  const host =
    headerList.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    headerList.get('host') ||
    'localhost:3000';
  const proto = headerList.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
  // v= is a cache-buster, not decoration. X downloads the card image into
  // pbs.twimg.com and keeps it keyed by URL; posting an unchanged URL shows the
  // OLD image for days. Bumping this makes X treat it as a new image, which is
  // the only way to replace a card that was already unfurled.
  const CARD_VERSION = '2';
  const cardPath = `/api/og?kind=pm-amm&cluster=${cluster}${market ? `&market=${encodeURIComponent(market)}` : ''}&v=${CARD_VERSION}`;
  const cardUrl = `${proto}://${host}${cardPath}`;

  return {
    title: 'Trade this market in one tap · $PREDICT pm-AMM',
    description:
      'Sovereign Predict pm-AMM on Solana Devnet. Open the link, connect a wallet, buy YES or NO at live on-chain odds.',
    robots: { index: false, follow: false },
    openGraph: {
      title: 'Trade this market in one tap · $PREDICT pm-AMM',
      description:
        'Buy YES or NO at live on-chain odds. Connect a wallet and sign — one tap, no forms.',
      type: 'website',
      images: [{ url: cardUrl, width: 1200, height: 630, alt: 'Sovereign Predict pm-AMM market' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Trade this market in one tap · $PREDICT pm-AMM',
      description: 'Buy YES or NO at live on-chain odds. Connect a wallet and sign.',
      images: [cardUrl],
    },
  };
}

export default async function BlinkPage({
  searchParams,
}: {
  searchParams: Promise<{ market?: string; cluster?: string }>;
}) {
  const params = await searchParams;
  return (
    <BlinkPreview
      market={params.market?.trim() || null}
      cluster={params.cluster === 'mainnet-beta' ? 'mainnet-beta' : 'devnet'}
    />
  );
}
