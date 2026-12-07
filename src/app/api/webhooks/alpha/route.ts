import { NextRequest, NextResponse } from 'next/server';
import {
  escapeTelegramMarkdown,
  readJsonWithLimit,
  safeSecretEqual,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

interface AlphaWebhookEvent {
  id: string;
  signature: string;
  type: string;
  source: string;
  feePayer: string;
  slot: number;
  timestamp: number;
  description: string;
  tokenMint?: string;
  solAmount?: number;
}

// Rolling in-memory ring buffer + bounded signature deduplication set
const RECENT_ALPHA_EVENTS: AlphaWebhookEvent[] = [];
const SEEN_SIGNATURES = new Set<string>();
const MAX_EVENTS = 40;
const MAX_SEEN_SIGS = 500;
const MAX_TXS_PER_CALL = 25;
const MAX_BODY_BYTES = 256 * 1024;

export async function GET() {
  return NextResponse.json({
    ok: true,
    count: RECENT_ALPHA_EVENTS.length,
    events: RECENT_ALPHA_EVENTS,
    webhookEndpoint: '/api/webhooks/alpha',
    authConfigured: Boolean((process.env.HELIUS_WEBHOOK_SECRET || '').trim()),
  });
}

export async function POST(req: NextRequest) {
  // Fail closed when HELIUS_WEBHOOK_SECRET is absent
  const expectedSecret = (process.env.HELIUS_WEBHOOK_SECRET || '').trim();
  if (!expectedSecret) {
    return NextResponse.json(
      { ok: false, error: 'Webhook authentication secret is not configured.' },
      { status: 503 }
    );
  }

  const rawAuth = (req.headers.get('authorization') || '').trim();
  const provided = rawAuth.replace(/^Bearer\s+/i, '').trim();
  if (!safeSecretEqual(provided, expectedSecret)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized webhook' }, { status: 401 });
  }

  const parsed = await readJsonWithLimit(req, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }

  const payload = parsed.data;
  const txs = Array.isArray(payload) ? payload : [payload];
  if (txs.length === 0 || txs.length > MAX_TXS_PER_CALL) {
    return NextResponse.json(
      { ok: false, error: `Expected 1..${MAX_TXS_PER_CALL} transaction events.` },
      { status: 400 }
    );
  }

  const ingested: AlphaWebhookEvent[] = [];
  let duplicatesSkipped = 0;

  for (const rawTx of txs) {
    if (!rawTx || typeof rawTx !== 'object' || Array.isArray(rawTx)) continue;
    const tx = rawTx as Record<string, unknown>;
    const sig = typeof tx.signature === 'string' ? tx.signature.trim().slice(0, 128) : '';
    if (!sig) continue;

    if (SEEN_SIGNATURES.has(sig)) {
      duplicatesSkipped += 1;
      continue;
    }
    if (SEEN_SIGNATURES.size >= MAX_SEEN_SIGS) {
      SEEN_SIGNATURES.clear();
    }
    SEEN_SIGNATURES.add(sig);

    const nativeTransfers = Array.isArray(tx.nativeTransfers) ? tx.nativeTransfers : [];
    const tokenTransfers = Array.isArray(tx.tokenTransfers) ? tx.tokenTransfers : [];
    const totalLamports = nativeTransfers.reduce(
      (sum: number, t: { amount?: number }) => sum + (Number(t?.amount) || 0),
      0
    );
    const evt: AlphaWebhookEvent = {
      id: sig,
      signature: sig,
      type: String(tx.type || 'SWAP').slice(0, 48),
      source: String(tx.source || 'HELIUS_ENHANCED').slice(0, 48),
      feePayer: String(tx.feePayer || '').slice(0, 64),
      slot: Number(tx.slot || 0),
      timestamp: Number(tx.timestamp || Math.floor(Date.now() / 1000)),
      description: String(tx.description || `${tx.type || 'TX'} observed via Helius webhook`).slice(
        0,
        280
      ),
      tokenMint:
        tokenTransfers[0] && typeof tokenTransfers[0] === 'object' && 'mint' in tokenTransfers[0]
          ? String((tokenTransfers[0] as { mint?: unknown }).mint || '').slice(0, 64) || undefined
          : undefined,
      solAmount: Number((totalLamports / 1e9).toFixed(4)),
    };
    ingested.push(evt);
    RECENT_ALPHA_EVENTS.unshift(evt);
  }

  if (RECENT_ALPHA_EVENTS.length > MAX_EVENTS) {
    RECENT_ALPHA_EVENTS.length = MAX_EVENTS;
  }

  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (botToken && chatId && ingested.length > 0) {
    const top = ingested[0];
    const walletLabel =
      top.feePayer.length > 10
        ? `${top.feePayer.slice(0, 6)}…${top.feePayer.slice(-4)}`
        : top.feePayer || 'unknown';
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `📡 *Helius Alpha Webhook*\nType: \`${escapeTelegramMarkdown(top.type)}\` · Source: \`${escapeTelegramMarkdown(top.source)}\`\nWallet: \`${escapeTelegramMarkdown(walletLabel)}\`\n${escapeTelegramMarkdown(top.description)}`,
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(4000),
    }).catch(() => {});
  }

  return NextResponse.json({
    ok: true,
    ingested: ingested.length,
    duplicatesSkipped,
  });
}
