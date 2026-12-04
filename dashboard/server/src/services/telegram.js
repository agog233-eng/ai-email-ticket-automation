// Telegram health check only. The dashboard NEVER sends Telegram messages.
import config from '../config.js';
import { AppError, toAppError } from '../lib/errors.js';

export async function getBotInfo() {
  if (!config.configured.telegram) {
    throw new AppError('TELEGRAM_NOT_CONFIGURED', 'TELEGRAM_BOT_TOKEN is not set.', 503);
  }
  let res;
  try {
    res = await fetch(`https://api.telegram.org/bot${config.telegram.botToken}/getMe`, {
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw toAppError(err, 'Telegram');
  }
  if (!res.ok) throw toAppError({ status: res.status === 404 ? 401 : res.status }, 'Telegram');
  const data = await res.json();
  if (!data.ok) throw new AppError('UPSTREAM_ERROR', 'Telegram: getMe returned ok=false.', 502);
  return { username: data.result?.username ?? null };
}
