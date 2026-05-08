import * as crypto from 'crypto';

export interface TelegramProfile {
  telegramId: string;
  username: string | null;
}

export type TelegramInitDataResult =
  | { ok: true; profile: TelegramProfile }
  | { ok: false; reason: string };

export function parseAndVerifyTelegramInitData(initData: string, botToken: string): TelegramInitDataResult {
  if (!initData) {
    return { ok: false, reason: 'Telegram initData header is empty' };
  }

  if (!botToken) {
    return { ok: false, reason: 'TELEGRAM_BOT_TOKEN is not configured' };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');

  if (!hash) {
    return { ok: false, reason: 'Telegram initData hash is missing' };
  }

  params.delete('hash');
  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const calculatedHash = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex');

  if (calculatedHash.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calculatedHash), Buffer.from(hash))) {
    return { ok: false, reason: 'Telegram initData signature is invalid' };
  }

  const userRaw = params.get('user');
  if (!userRaw) {
    return { ok: false, reason: 'Telegram initData user payload is missing' };
  }

  let user: { id?: number | string; username?: string };
  try {
    user = JSON.parse(userRaw) as { id?: number | string; username?: string };
  } catch {
    return { ok: false, reason: 'Telegram initData user payload is invalid JSON' };
  }

  if (!user.id) {
    return { ok: false, reason: 'Telegram initData user id is missing' };
  }

  return {
    ok: true,
    profile: {
      telegramId: String(user.id),
      username: user.username ?? null,
    },
  };
}
