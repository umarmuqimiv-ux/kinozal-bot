import { Composer, InlineKeyboard, InputFile } from 'grammy';
import type { BotContext } from '../types';
import { adminOnlyMiddleware } from '../middlewares/adminOnly';
import { isEnvAdmin } from '../services/adminService';
import {
  buildAdminPanelKeyboard,
  buildBackToAdminKeyboard,
  buildBanMenuKeyboard,
  buildCatalogAdminKeyboard,
  buildCollectionsAdminKeyboard,
  buildDeleteCatalogKeyboard,
  buildChannelsMenuKeyboard,
} from '../keyboards/adminKeyboards';
import { listChannels, removeChannel, getChannelById } from '../services/channelService';
import { getAllUsersForExport, generateUsersCsv, getUserStats } from '../services/userService';
import { createDraftMovieFromBot, getMovieStats } from '../services/movieService';
import { backupTelegramMessage } from '../services/storageService';
import { logger } from '../services/logger';
import { listCollections } from '../services/catalogService';
import { escapeHtml, TEXTS } from '../texts';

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

// Direct video / video-document intake from the configured admin -> saves a draft for the Mini App.
adminHandlers.on(['message:video', 'message:document'], async (ctx, next) => {
  const userId = ctx.from?.id;
  if (!userId || !isEnvAdmin(BigInt(userId), ctx.config.adminIds)) {
    if (ctx.chat?.type === 'private' && userId) {
      logger.warn('Ignoring private media from a non-admin account', { userId });
    }
    return next();
  }
  if (ctx.chat?.type !== 'private') {
    logger.warn('Ignoring admin media upload outside a private chat', { userId, chatType: ctx.chat?.type });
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

  logger.info('Received admin movie upload', {
    userId,
    messageId: msg.message_id,
    fileType,
    hasFileId: true,
  });

  const title = extractVideoTitle(rawName, msg.caption);
  let storageMessageId: number | null;
  try {
    storageMessageId = await backupTelegramMessage(
      ctx.api,
      ctx.config.storageChannelId,
      msg.chat.id,
      msg.message_id
    );
  } catch (error) {
    logger.error('Failed to back up admin movie upload to storage channel', error, {
      userId,
      messageId: msg.message_id,
    });
    await ctx.reply(TEXTS.admin.draftIntake.backupFailed, { parse_mode: 'HTML' });
    return;
  }
  let draft: Awaited<ReturnType<typeof createDraftMovieFromBot>>;
  try {
    draft = await createDraftMovieFromBot({
      fileId,
      fileType,
      title,
      durationSec,
      storageMessageId,
    });
  } catch (error) {
    logger.error('Failed to persist admin movie draft', error, {
      userId,
      messageId: msg.message_id,
      fileType,
    });
    await ctx.reply(TEXTS.admin.draftIntake.saveFailed, { parse_mode: 'HTML' });
    return;
  }
  logger.info('Admin movie draft persisted', {
    userId,
    messageId: msg.message_id,
    movieId: draft.id,
    code: draft.code,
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

adminCallbacks.callbackQuery('adm:catalog', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx
    .editMessageText(TEXTS.admin.catalog.menuTitle, {
      parse_mode: 'HTML',
      reply_markup: buildCatalogAdminKeyboard(),
    })
    .catch(() => undefined);
});

adminCallbacks.callbackQuery('adm:add_series', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('addSeriesConversation');
});

adminCallbacks.callbackQuery('adm:add_season', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('addSeasonConversation');
});

adminCallbacks.callbackQuery('adm:add_episode', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.conversation.enter('addEpisodeConversation');
});

adminCallbacks.callbackQuery('adm:collections', async (ctx) => {
  await ctx.answerCallbackQuery();
  const collections = await listCollections();
  const list =
    collections.length > 0
      ? `\n\n${collections.map((collection) => `• ${escapeHtml(collection.name)}`).join('\n')}`
      : `\n\n${TEXTS.admin.catalog.collectionsEmpty}`;
  await ctx
    .editMessageText(`${TEXTS.admin.catalog.collectionsTitle(collections.length)}${list}`, {
      parse_mode: 'HTML',
      reply_markup: buildCollectionsAdminKeyboard(),
    })
    .catch(() => undefined);
});

for (const action of ['create', 'rename', 'add', 'remove', 'delete'] as const) {
  adminCallbacks.callbackQuery(`adm:collection_${action}`, async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.conversation.enter('collectionManagementConversation');
  });
}

adminCallbacks.callbackQuery('adm:delete_catalog', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx
    .editMessageText(TEXTS.admin.catalog.askDeleteType, {
      parse_mode: 'HTML',
      reply_markup: buildDeleteCatalogKeyboard(),
    })
    .catch(() => undefined);
});

for (const itemType of ['series', 'season', 'episode'] as const) {
  adminCallbacks.callbackQuery(`adm:delete_${itemType}`, async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.conversation.enter('deleteCatalogConversation');
  });
}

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
