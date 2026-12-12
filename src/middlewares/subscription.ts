import type { MiddlewareFn } from 'grammy';
import type { BotContext } from '../types';
import { isAdmin } from '../services/adminService';
import { checkUserSubscription } from '../services/channelService';
import { buildSubscriptionKeyboard } from '../keyboards/userKeyboards';
import { TEXTS } from '../texts';

export async function ensureSubscribed(ctx: BotContext): Promise<boolean> {
  const userId = ctx.from?.id;
  if (!userId) return true;

  const bigUserId = BigInt(userId);
  if (await isAdmin(bigUserId, ctx.config.adminIds)) {
    return true;
  }

  const result = await checkUserSubscription(ctx.api, bigUserId);
  if (result.isSubscribed) {
    return true;
  }

  const keyboard = buildSubscriptionKeyboard(result.missingChannels);
  await ctx.reply(TEXTS.subscriptionRequired, {
    parse_mode: 'HTML',
    reply_markup: keyboard,
    link_preview_options: { is_disabled: true },
  });
  return false;
}

export const subscriptionMiddleware: MiddlewareFn<BotContext> = async (ctx, next) => {
  // Always allow /start (handled directly so user is saved first) and check_sub callback
  const text = ctx.message?.text;
  if (text && text.startsWith('/start')) {
    return next();
  }
  if (ctx.callbackQuery?.data === 'check_sub') {
    return next();
  }
  if (text && text.startsWith('/admin')) {
    return next();
  }
  if (ctx.callbackQuery?.data?.startsWith('adm:')) {
    return next();
  }

  const ok = await ensureSubscribed(ctx);
  if (!ok) {
    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery().catch(() => undefined);
    }
    return;
  }

  return next();
};
