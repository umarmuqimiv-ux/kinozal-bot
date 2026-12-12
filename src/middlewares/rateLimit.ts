import type { MiddlewareFn } from 'grammy';
import type { BotContext } from '../types';
import { TEXTS } from '../texts';

interface RateEntry {
  lastRequestAt: number;
  lastWarnedAt: number;
}

export function createRateLimitMiddleware(limitMs = 1000): MiddlewareFn<BotContext> {
  const userTimestamps = new Map<number, RateEntry>();

  // Periodically prune entries older than 60 seconds to prevent memory growth
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - 60_000;
    for (const [uid, entry] of userTimestamps.entries()) {
      if (entry.lastRequestAt < cutoff) {
        userTimestamps.delete(uid);
      }
    }
  }, 60_000);
  cleanupTimer.unref();

  return async (ctx, next) => {
    const userId = ctx.from?.id;
    if (!userId) {
      return next();
    }

    // Do not rate-limit env admins
    if (ctx.config.adminIds.includes(BigInt(userId))) {
      return next();
    }

    const now = Date.now();
    const existing = userTimestamps.get(userId);

    if (existing && now - existing.lastRequestAt < limitMs) {
      if (now - existing.lastWarnedAt >= 3000) {
        existing.lastWarnedAt = now;
        if (ctx.callbackQuery) {
          await ctx.answerCallbackQuery({ text: TEXTS.rateLimitWarning, show_alert: false }).catch(() => undefined);
        } else {
          await ctx.reply(TEXTS.rateLimitWarning).catch(() => undefined);
        }
      }
      return;
    }

    userTimestamps.set(userId, {
      lastRequestAt: now,
      lastWarnedAt: existing?.lastWarnedAt ?? 0,
    });

    return next();
  };
}
