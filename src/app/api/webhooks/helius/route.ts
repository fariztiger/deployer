import { NextRequest, NextResponse } from 'next/server';
import { LAMPORTS_PER_SOL } from '@solana/web3.js';
import { SOVEREIGN_PREDICT_URL, TREASURY_WALLET } from '@/lib/constants';
import { escapeHtml, readJsonWithLimit, safeSecretEqual } from '@/lib/security';

export const dynamic = 'force-dynamic';

interface HeliusNativeTransfer {
  fromUserAccount?: string;
  toUserAccount?: string;
  amount?: number;
}

interface HeliusWebhookTx {
  signature?: string;
  description?: string;
  type?: string;
  feePayer?: string;
  nativeTransfers?: HeliusNativeTransfer[];
}

const SEEN_SIGNATURES = new Set<string>();
const MAX_SEEN_SIGS = 500;
const MAX_TXS_PER_CALL = 25;
const MAX_BODY_BYTES = 256 * 1024;

function shortAddr(addr: string): string {
  return addr.length > 10 ? `${addr.slice(0, 4)}...${addr.slice(-4)}` : addr;
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: '/api/webhooks/helius',
    treasury: TREASURY_WALLET,
    configured: {
      telegramBot: Boolean((process.env.TELEGRAM_BOT_TOKEN || '').trim()),
      telegramChat: Boolean((process.env.TELEGRAM_CHAT_ID || '').trim()),
      webhookAuth: Boolean((process.env.HELIUS_WEBHOOK_SECRET || '').trim()),
    },
    note: 'POST requests fail closed (HTTP 503) unless HELIUS_WEBHOOK_SECRET is configured.',
  });
}

export async function POST(req: NextRequest) {
  // Fail closed when HELIUS_WEBHOOK_SECRET is absent
  const secret = (process.env.HELIUS_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: 'Webhook authentication secret is not configured.' },
      { status: 503 }
    );
  }

  const authHeader = (req.headers.get('authorization') || '').trim();
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!safeSecretEqual(token, secret)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized webhook caller' }, { status: 401 });
  }

  const parsed = await readJsonWithLimit(req, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }

  const body = parsed.data;
  const events: HeliusWebhookTx[] = Array.isArray(body)
    ? (body as HeliusWebhookTx[])
    : [body as HeliusWebhookTx];

  if (events.length === 0 || events.length > MAX_TXS_PER_CALL) {
    return NextResponse.json(
      { ok: false, error: `Expected 1..${MAX_TXS_PER_CALL} transaction events.` },
      { status: 400 }
    );
  }

  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  const alerts: string[] = [];
  let duplicatesSkipped = 0;

  for (const tx of events) {
    if (!tx || typeof tx !== 'object') continue;
    const sig = typeof tx.signature === 'string' ? tx.signature.trim().slice(0, 128) : '';
    if (sig) {
      if (SEEN_SIGNATURES.has(sig)) {
        duplicatesSkipped += 1;
        continue;
      }
      if (SEEN_SIGNATURES.size >= MAX_SEEN_SIGS) SEEN_SIGNATURES.clear();
      SEEN_SIGNATURES.add(sig);
    }

    const transfers = Array.isArray(tx.nativeTransfers) ? tx.nativeTransfers : [];
    const incomingLamports = transfers
      .filter((t) => t?.toUserAccount === TREASURY_WALLET && Number(t.amount) > 0)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    if (incomingLamports <= 0) continue;

    const sol = incomingLamports / LAMPORTS_PER_SOL;
    const sender =
      transfers.find((t) => t?.toUserAccount === TREASURY_WALLET)?.fromUserAccount ||
      tx.feePayer ||
      'Unknown';

    const lines = [
      `<b>TREASURY TRANSFER OBSERVED</b>`,
      `<b>Amount:</b> <code>${sol.toFixed(4)} SOL</code>`,
      `<b>Sender:</b> <code>${escapeHtml(shortAddr(sender))}</code>`,
      sig
        ? `<a href="${SOVEREIGN_PREDICT_URL}/scanner/tx/${encodeURIComponent(sig)}?cluster=devnet">Inspect on Sovereign Scan</a>`
        : null,
      `<i>Webhook telemetry only — verify against confirmed on-chain state before granting access.</i>`,
    ]
      .filter(Boolean)
      .join('\n');

    alerts.push(lines);

    if (botToken && chatId) {
      try {
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: lines,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        // continue processing remaining events
      }
    }
  }

  return NextResponse.json({
    ok: true,
    processed: events.length,
    matchedTransfers: alerts.length,
    duplicatesSkipped,
    telegramDispatched: Boolean(botToken && chatId && alerts.length > 0),
    note: 'Advisory telemetry only; never used directly to grant financial entitlements.',
  });
}
