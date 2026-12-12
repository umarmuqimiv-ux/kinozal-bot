import { Composer, InputFile } from 'grammy';
import type { BotContext } from '../types';
import { adminOnlyMiddleware } from '../middlewares/adminOnly';
import {
  buildAdminPanelKeyboard,
  buildAdminsMenuKeyboard,
  buildBackToAdminKeyboard,
  buildBanMenuKeyboard,
  buildChannelsMenuKeyboard,
} from '../keyboards/adminKeyboards';
import { listChannels, removeChannel, getChannelById } from '../services/channelService';
import { getAllUsersForExport, generateUsersCsv, getUserStats } from '../services/userService';
import { getMovieStats } from '../services/movieService';
import { listAdmins } from '../services/adminService';
import { TEXTS } from '../texts';

export const adminHandlers = new Composer<BotContext>();

// Apply adminOnlyMiddleware to /admin and all adm:* callbacks
adminHandlers.command('admin', adminOnlyMiddleware, async (ctx) => {
  await ctx.reply(TEXTS.admin.panelTitle, {
    parse_mode: 'HTML',
    reply_markup: buildAdminPanelKeyboard(),
  });
});

const adminCallbacks = adminHandlers.filter((ctx) =>
  Boolean(ctx.callbackQuery?.data?.startsWith('adm:'))
);
adminCallbacks.use(adminOnlyMiddleware);

adminCallbacks.callbackQuery('adm:panel', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.editMessageText(TEXTS.admin.panelTitle, {
    parse_mode: 'HTML',
    reply_markup: buildAdminPanelKeyboard(),
  }).catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:close', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.deleteMessage().catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:add_movie', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('addMovieConversation');
});

adminCallbacks.callbackQuery('adm:edit_movie', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('editMovieConversation');
});

adminCallbacks.callbackQuery('adm:delete_movie', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('deleteMovieConversation');
});

adminCallbacks.callbackQuery('adm:channels', async (ctx) => {
  await ctx.answerCallbackQuery();
  const channels = await listChannels();
  const header =
    channels.length > 0
      ? `${TEXTS.admin.channels.menuTitle(channels.length)}\n\n${TEXTS.admin.channels.listHeader}`
      : `${TEXTS.admin.channels.menuTitle(0)}\n\n${TEXTS.admin.channels.listEmpty}`;

  await ctx.editMessageText(header, {
    parse_mode: 'HTML',
    reply_markup: buildChannelsMenuKeyboard(channels),
  }).catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:ch_add', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('addChannelConversation');
});

adminCallbacks.callbackQuery(/^adm:ch_del:(\d+)$/, async (ctx) => {
  const id = Number(ctx.match[1]);
  const ch = await getChannelById(id);
  if (!ch) {
    await ctx.answerCallbackQuery({ text: TEXTS.actionExpired, show_alert: true });
    return;
  }

  await removeChannel(id);
  await ctx.answerCallbackQuery({
    text: TEXTS.admin.channels.deleted(ch.title).replace(/<[^>]+>/g, ''),
  });

  const channels = await listChannels();
  const header =
    channels.length > 0
      ? `${TEXTS.admin.channels.menuTitle(channels.length)}\n\n${TEXTS.admin.channels.listHeader}`
      : `${TEXTS.admin.channels.menuTitle(0)}\n\n${TEXTS.admin.channels.listEmpty}`;

  await ctx.editMessageText(header, {
    parse_mode: 'HTML',
    reply_markup: buildChannelsMenuKeyboard(channels),
  }).catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:stats', async (ctx) => {
  await ctx.answerCallbackQuery();
  const [userStats, movieStats] = await Promise.all([getUserStats(), getMovieStats()]);

  await ctx.editMessageText(
    TEXTS.admin.stats.template({
      ...userStats,
      ...movieStats,
    }),
    {
      parse_mode: 'HTML',
      reply_markup: buildBackToAdminKeyboard(),
    }
  ).catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:broadcast', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('broadcastConversation');
});

adminCallbacks.callbackQuery('adm:admins', async (ctx) => {
  await ctx.answerCallbackQuery();
  const admins = await listAdmins(ctx.config.adminIds);
  await ctx.editMessageText(TEXTS.admin.admins.menu(admins), {
    parse_mode: 'HTML',
    reply_markup: buildAdminsMenuKeyboard(),
  }).catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:adm_add', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('addAdminConversation');
});

adminCallbacks.callbackQuery('adm:adm_del', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('removeAdminConversation');
});

adminCallbacks.callbackQuery('adm:ban_menu', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.editMessageText(TEXTS.admin.ban.menuTitle, {
    parse_mode: 'HTML',
    reply_markup: buildBanMenuKeyboard(),
  }).catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:ban_user', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('banUserConversation');
});

adminCallbacks.callbackQuery('adm:unban_user', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('unbanUserConversation');
});

adminCallbacks.callbackQuery('adm:export_csv', async (ctx) => {
  await ctx.answerCallbackQuery({ text: TEXTS.admin.exportCsv.generating });
  const users = await getAllUsersForExport();
  const csvBuffer = generateUsersCsv(users);
  const dateTag = new Date().toISOString().slice(0, 10);

  await ctx.replyWithDocument(new InputFile(csvBuffer, `kinozal_users_${dateTag}.csv`), {
    caption: TEXTS.admin.exportCsv.caption(users.length),
    parse_mode: 'HTML',
  });
});
