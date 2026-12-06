import { NextResponse } from 'next/server';

const ACTION_JSON_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
  'Access-Control-Expose-Headers': 'X-Action-Version, X-Blockchain-Ids',
  'X-Action-Version': '2.2.1',
  // The pm-AMM Action defaults to Devnet; the crowdfund Action is Mainnet.
  // Advertise both supported networks so clients can validate each route.
  // pm-AMM is listed FIRST because it is the default rule now.
  'X-Blockchain-Ids': 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1,solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
};

/**
 * Blink routing table.
 *
 * IMPORTANT: these rules resolve top-down and the first match wins. The
 * catch-all used to point at the crowdfund action, so any prediction-market
 * Blink (?market=..., /pm-amm/...) fell through to the crowdfund card and
 * rendered "crowdfund / Raised / VIP / Founding / SOL tier" wording on a
 * prediction market. The catch-all now points at pm-AMM, and the crowdfund
 * action is only reachable by asking for it explicitly.
 */
const ACTIONS_PAYLOAD = {
  rules: [
    {
      pathPattern: '/crowdfund/**',
      apiPath: '/api/actions/crowdfund',
    },
    {
      pathPattern: '/crowdfund',
      apiPath: '/api/actions/crowdfund',
    },
    {
      pathPattern: '/pm-amm/**',
      apiPath: '/api/actions/pm-amm',
    },
    {
      pathPattern: '/pm-amm',
      apiPath: '/api/actions/pm-amm',
    },
    {
      pathPattern: '/**',
      apiPath: '/api/actions/pm-amm',
    },
  ],
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTION_JSON_HEADERS });
}

export async function GET() {
  return NextResponse.json(ACTIONS_PAYLOAD, { headers: ACTION_JSON_HEADERS });
}
