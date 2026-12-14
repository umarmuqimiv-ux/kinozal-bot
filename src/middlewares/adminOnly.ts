import type { MiddlewareFn } from 'grammy';
import type { BotContext } from '../types';
import { isAdmin } from '../services/adminService';
import { TEXTS } from '../texts';

export async function checkCtxIsAdmin(ctx: BotContext): Promise<boolean> {
  const userId = ctx.from?.id;
  if (!userId || ctx.chat?.type !== 'private') return false;
  return isAdmin(BigInt(userId), ctx.config.adminIds);
}

export const adminOnlyMiddleware: MiddlewareFn<BotContext> = async (ctx, next) => {
  const allowed = await checkCtxIsAdmin(ctx);
  if (!allowed) {
    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({ text: TEXTS.admin.noAccess, show_alert: true }).catch(() => undefined);
    } else {
      await ctx.reply(TEXTS.admin.noAccess).catch(() => undefined);
    }
    return;
  }
  return next();
};
