import type { MiddlewareFn } from 'grammy';
import type { BotContext } from '../types';
import { getBannedUser, isAdmin } from '../services/adminService';
import { TEXTS } from '../texts';

export const banCheckMiddleware: MiddlewareFn<BotContext> = async (ctx, next) => {
  const userId = ctx.from?.id;
  if (!userId) {
    return next();
  }

  const bigUserId = BigInt(userId);
  if (await isAdmin(bigUserId, ctx.config.adminIds)) {
    return next();
  }

  const banned = await getBannedUser(bigUserId);
  if (banned) {
    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({
        text: TEXTS.bannedUser(banned.reason).replace(/<[^>]+>/g, ''),
        show_alert: true,
      }).catch(() => undefined);
    } else {
      await ctx.reply(TEXTS.bannedUser(banned.reason), { parse_mode: 'HTML' }).catch(() => undefined);
    }
    return;
  }

  return next();
};
