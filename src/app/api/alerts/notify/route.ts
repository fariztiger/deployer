import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  escapeTelegramMarkdown,
  getClientIp,
  readJsonWithLimit,
  safeSecretEqual,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

interface AlertNotifyBody {
  title?: string;
  assetLabel?: string;
  kind?: string;
  whyFired?: string[];
  severity?: 'info' | 'alpha' | 'warning';
  testPing?: boolean;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit('alerts-notify', ip, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Alert dispatch rate limit exceeded.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const parsed = await readJsonWithLimit(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }
  if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
    return NextResponse.json({ ok: false, error: 'Expected JSON object body.' }, { status: 400 });
  }

  const body = parsed.data as AlertNotifyBody;
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  const alertsSecret = (process.env.ALERTS_API_SECRET || '').trim();

  const rawTitle = typeof body.title === 'string' ? body.title.slice(0, 120) : 'Sovereign Smart Alert';
  const rawAsset = typeof body.assetLabel === 'string' ? body.assetLabel.slice(0, 60) : 'GLOBAL';
  const rawReasons =
    Array.isArray(body.whyFired) && body.whyFired.length > 0
      ? body.whyFired
          .slice(0, 8)
          .map((r) => String(r).slice(0, 200))
      : ['Manual test ping from Sovereign Protocol terminal'];

  const icon = body.severity === 'warning' ? '🚨' : body.severity === 'alpha' ? '⚡' : '🔔';
  const message = [
    `${icon} *SovereignNotifier · ${escapeTelegramMarkdown(rawTitle)}*`,
    `Asset: \`${escapeTelegramMarkdown(rawAsset)}\``,
    `*Why this fired:*`,
    ...rawReasons.map((r) => `• ${escapeTelegramMarkdown(r)}`),
  ].join('\n');

  // If Telegram is not configured, return a safe local preview (no external dispatch)
  if (!botToken || !chatId) {
    return NextResponse.json({
      ok: true,
      delivered: false,
      mode: 'local_preview',
      previewText: message,
      note: 'Telegram credentials not configured; rendered locally.',
    });
  }

  // Fail closed when live Telegram dispatch is enabled: require ALERTS_API_SECRET
  if (!alertsSecret) {
    return NextResponse.json(
      { ok: false, error: 'Live Telegram dispatch disabled until ALERTS_API_SECRET is configured.' },
      { status: 503 }
    );
  }

  const authHeader = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  const headerToken = (req.headers.get('x-alerts-secret') || '').trim();
  const provided = authHeader || headerToken;
  if (!safeSecretEqual(provided, alertsSecret)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized alert dispatch' }, { status: 401 });
  }

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(4500),
    });

    const ok = tgRes.ok;
    return NextResponse.json({
      ok: true,
      delivered: ok,
      mode: ok ? 'telegram_live' : 'telegram_error',
    });
  } catch {
    return NextResponse.json(
      { ok: false, delivered: false, mode: 'telegram_error', error: 'Upstream Telegram error' },
      { status: 502 }
    );
  }
}
