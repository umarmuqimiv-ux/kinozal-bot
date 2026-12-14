import { Composer, InlineKeyboard, InputFile } from 'grammy';
import type { BotContext } from '../types';
import { adminOnlyMiddleware } from '../middlewares/adminOnly';
import { isEnvAdmin } from '../services/adminService';
import {
  buildAdminPanelKeyboard,
  buildBackToAdminKeyboard,
  buildBanMenuKeyboard,
  buildChannelsMenuKeyboard,
} from '../keyboards/adminKeyboards';
import { listChannels, removeChannel, getChannelById } from '../services/channelService';
import { getAllUsersForExport, generateUsersCsv, getUserStats } from '../services/userService';
import { createDraftMovieFromBot, getMovieStats } from '../services/movieService';
import { TEXTS } from '../texts';

export const adminHandlers = new Composer<BotContext>();

function extractVideoTitle(rawName?: string, caption?: string): string {
  if (caption && caption.trim()) {
    return caption.trim().split('\n')[0].slice(0, 120);
  }
  if (rawName && rawName.trim()) {
    return rawName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 120);
  }
  return 'Yangi kino';
}

// Direct video / video-document intake from ADMIN_IDS in private chat -> saves as DRAFT for Mini App
adminHandlers.on(['message:video', 'message:document'], async (ctx, next) => {
  const userId = ctx.from?.id;
  if (!userId || !isEnvAdmin(BigInt(userId), ctx.config.adminIds)) {
    return next();
  }
  if (ctx.chat?.type !== 'private') {
    return next();
  }

  const msg = ctx.message;
  let fileId: string | undefined;
  let fileType: 'video' | 'document' = 'video';
  let durationSec: number | undefined;
  let rawName: string | undefined;

  if (msg.video) {
    fileId = msg.video.file_id;
    fileType = 'video';
    durationSec = msg.video.duration;
    rawName = msg.video.file_name;
  } else if (msg.document) {
    const mime = msg.document.mime_type ?? '';
    const fileName = msg.document.file_name ?? '';
    const isVideoDoc =
      mime.startsWith('video/') || /\.(mp4|mkv|avi|mov|webm|m4v)$/i.test(fileName);
    if (!isVideoDoc) {
      return next();
    }
    fileId = msg.document.file_id;
    fileType = 'document';
    rawName = fileName;
  }

  if (!fileId) {
    return next();
  }

  const title = extractVideoTitle(rawName, msg.caption);
  const draft = await createDraftMovieFromBot({
    fileId,
    fileType,
    title,
    durationSec,
  });

  const keyboard = ctx.config.webappUrl
    ? new InlineKeyboard().webApp(
        TEXTS.admin.draftIntake.openAdminMiniApp,
        `${ctx.config.webappUrl}?startapp=admin_draft_${draft.id}`
      )
    : undefined;

  await ctx.reply(TEXTS.admin.draftIntake.saved(draft.title, draft.code), {
    parse_mode: 'HTML',
    reply_markup: keyboard,
  });
});

// Apply adminOnlyMiddleware to /admin and all adm:* callbacks
adminHandlers.command('admin', adminOnlyMiddleware, async (ctx) => {
  await ctx.reply(TEXTS.admin.panelTitle, {
    parse_mode: 'HTML',
    reply_markup: buildAdminPanelKeyboard(ctx.config.webappUrl),
  });
});

const adminCallbacks = adminHandlers.filter((ctx) =>
  Boolean(ctx.callbackQuery?.data?.startsWith('adm:'))
);
adminCallbacks.use(adminOnlyMiddleware);

adminCallbacks.callbackQuery('adm:panel', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx
    .editMessageText(TEXTS.admin.panelTitle, {
      parse_mode: 'HTML',
      reply_markup: buildAdminPanelKeyboard(ctx.config.webappUrl),
    })
    .catch(() => undefined);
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

  await ctx
    .editMessageText(header, {
      parse_mode: 'HTML',
      reply_markup: buildChannelsMenuKeyboard(channels),
    })
    .catch(() => undefined);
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

  await ctx
    .editMessageText(header, {
      parse_mode: 'HTML',
      reply_markup: buildChannelsMenuKeyboard(channels),
    })
    .catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:stats', async (ctx) => {
  await ctx.answerCallbackQuery();
  const [userStats, movieStats] = await Promise.all([getUserStats(), getMovieStats()]);

  await ctx
    .editMessageText(
      TEXTS.admin.stats.template({
        ...userStats,
        ...movieStats,
      }),
      {
        parse_mode: 'HTML',
        reply_markup: buildBackToAdminKeyboard(),
      }
    )
    .catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:broadcast', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('broadcastConversation');
});

adminCallbacks.callbackQuery('adm:ban_menu', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx
    .editMessageText(TEXTS.admin.ban.menuTitle, {
      parse_mode: 'HTML',
      reply_markup: buildBanMenuKeyboard(),
    })
    .catch(() => undefined);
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
