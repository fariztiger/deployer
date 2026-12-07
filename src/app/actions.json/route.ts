import { NextResponse } from 'next/server';

const ACTION_JSON_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
  'Access-Control-Expose-Headers': 'X-Action-Version, X-Blockchain-Ids',
  'X-Action-Version': '2.2.1',
  // Devnet-only pm-AMM Solana Action rules for the hackathon demo.
  'X-Blockchain-Ids': 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1',
};

const ACTIONS_PAYLOAD = {
  rules: [
    {
      pathPattern: '/pm-amm',
      apiPath: '/api/actions/pm-amm',
    },
    {
      pathPattern: '/',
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
