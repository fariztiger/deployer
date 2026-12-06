import type { Metadata } from 'next';
import { BlinkPreview } from '@/components/BlinkPreview';

export const metadata: Metadata = {
  title: 'Blink Preview · $PREDICT pm-AMM',
  description:
    'Preview the Sovereign Predict pm-AMM Solana Action exactly as a Blink client sees it, without depending on third-party viewers.',
  robots: { index: false, follow: false },
};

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
