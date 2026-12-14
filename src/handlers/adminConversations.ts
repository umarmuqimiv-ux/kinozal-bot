import type { BaseContext, BotConversation } from '../types';
import {
  createMovie,
  deleteMovie,
  getMovieByCode,
  getNextAvailableCode,
  updateMovie,
} from '../services/movieService';
import {
  addChannel,
  getChannelByChatId,
  verifyBotIsChannelAdmin,
} from '../services/channelService';
import {
  banUser,
  isAdmin,
  isEnvAdmin,
  unbanUser,
} from '../services/adminService';
import { getUserStats } from '../services/userService';
import { runBroadcast } from '../services/broadcastService';
import { logger } from '../services/logger';
import { backupTelegramMessage } from '../services/storageService';
import { getCollectionByName, getSeriesByCode } from '../services/catalogService';
import {
  buildCancelInlineKeyboard,
  buildConfirmKeyboard,
  buildEditFieldKeyboard,
  buildSkipOrCancelKeyboard,
  buildSuggestedCodeKeyboard,
} from '../keyboards/adminKeyboards';
import {
  isValidUrl,
  normalizeChannelIdentifier,
  normalizeText,
  parseMovieYear,
  parsePositiveInt,
  parseTelegramId,
} from '../services/validation';
import { TEXTS } from '../texts';

type CancelResult = { cancelled: true };
export type StepResult<T> = CancelResult | { cancelled: false; ctx: T };

function isCancelText(text?: string): boolean {
  if (!text) return false;
  const t = text.trim().toLowerCase();
  return t === '/cancel' || t === TEXTS.buttons.cancel.toLowerCase();
}

export function isAdminPrivateChat(ctx: BaseContext): boolean {
  return (
    ctx.chat?.type === 'private' &&
    ctx.from !== undefined &&
    isEnvAdmin(BigInt(ctx.from.id), ctx.config.adminIds)
  );
}

export async function waitNextOrCancel(
  conversation: BotConversation
): Promise<StepResult<BaseContext>> {
  while (true) {
    const ctx = await conversation.wait();
    if (!isAdminPrivateChat(ctx)) {
      if (ctx.callbackQuery) {
        await ctx
          .answerCallbackQuery({ text: TEXTS.admin.noAccess, show_alert: true })
          .catch(() => undefined);
      }
      continue;
    }
    if (ctx.callbackQuery?.data === 'conv:cancel') {
      await ctx.answerCallbackQuery().catch(() => undefined);
      await ctx.reply(TEXTS.cancelled, { parse_mode: 'HTML' });
      return { cancelled: true };
    }
    if (ctx.message?.text && isCancelText(ctx.message.text)) {
      await ctx.reply(TEXTS.cancelled, { parse_mode: 'HTML' });
      return { cancelled: true };
    }
    return { cancelled: false, ctx };
  }
}

export async function addMovieConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();

  // 1. Video / Document
  await ctx.reply(TEXTS.admin.addMovie.askVideo, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  let fileId = '';
  let fileType: 'video' | 'document' = 'video';
  let sourceChatId = 0;
  let sourceMessageId = 0;

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const msg = res.ctx.message;
    if (msg?.video) {
      fileId = msg.video.file_id;
      fileType = 'video';
      sourceChatId = msg.chat.id;
      sourceMessageId = msg.message_id;
      break;
    }
    if (msg?.document) {
      fileId = msg.document.file_id;
      fileType = 'document';
      sourceChatId = msg.chat.id;
      sourceMessageId = msg.message_id;
      break;
    }
    await res.ctx.reply(TEXTS.admin.addMovie.invalidVideo, {
      parse_mode: 'HTML',
      reply_markup: cancelKb,
    });
  }

  // 2. Movie Code (with auto-suggested next free code)
  const suggestedCode = await conversation.external(() => getNextAvailableCode());
  await ctx.reply(TEXTS.admin.addMovie.askCode(suggestedCode), {
    parse_mode: 'HTML',
    reply_markup: buildSuggestedCodeKeyboard(suggestedCode),
  });

  let code = 0;
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    let candidate: number | null = null;
    const cbData = res.ctx.callbackQuery?.data;
    if (cbData && cbData.startsWith('conv:use_code:')) {
      await res.ctx.answerCallbackQuery().catch(() => undefined);
      candidate = parsePositiveInt(cbData.replace('conv:use_code:', ''));
    } else if (res.ctx.message?.text) {
      candidate = parsePositiveInt(res.ctx.message.text);
    }

    if (!candidate) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidCode, {
        parse_mode: 'HTML',
        reply_markup: buildSuggestedCodeKeyboard(suggestedCode),
      });
      continue;
    }

    const exists = await conversation.external(async () => {
      const [movie, series] = await Promise.all([
        getMovieByCode(candidate!),
        getSeriesByCode(candidate!),
      ]);
      return movie !== null || series !== null;
    });
    if (exists) {
      await res.ctx.reply(TEXTS.admin.addMovie.codeAlreadyExists(candidate), {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    code = candidate;
    break;
  }

  // 3. Title
  await ctx.reply(TEXTS.admin.addMovie.askTitle, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });
  let title = '';
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    const parsed = res.ctx.message?.text ? normalizeText(res.ctx.message.text, 1, 500) : null;
    if (!parsed) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidTitle, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }
    title = parsed;
    break;
  }

  // 4. Description
  await ctx.reply(TEXTS.admin.addMovie.askDescription, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });
  let description = '';
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    const parsed = res.ctx.message?.text ? normalizeText(res.ctx.message.text, 1, 3000) : null;
    if (!parsed) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidDescription, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }
    description = parsed;
    break;
  }

  // 5. Genre
  await ctx.reply(TEXTS.admin.addMovie.askGenre, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });
  let genre = '';
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    const parsed = res.ctx.message?.text ? normalizeText(res.ctx.message.text, 2, 255) : null;
    if (!parsed) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidGenre, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }
    genre = parsed;
    break;
  }

  // 6. Year
  await ctx.reply(TEXTS.admin.addMovie.askYear, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });
  let year = 0;
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    const parsed = res.ctx.message?.text ? parseMovieYear(res.ctx.message.text) : null;
    if (!parsed) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidYear, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }
    year = parsed;
    break;
  }

  // 7. Language
  await ctx.reply(TEXTS.admin.addMovie.askLanguage, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });
  let language = '';
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    const parsed = res.ctx.message?.text ? normalizeText(res.ctx.message.text, 2, 128) : null;
    if (!parsed) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidLanguage, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }
    language = parsed;
    break;
  }

  // 8. Quality
  await ctx.reply(TEXTS.admin.addMovie.askQuality, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });
  let quality = '';
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    const parsed = res.ctx.message?.text ? normalizeText(res.ctx.message.text, 2, 64) : null;
    if (!parsed) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidQuality, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }
    quality = parsed;
    break;
  }

  // 9. Confirm & Save
  await ctx.reply(
    TEXTS.admin.addMovie.confirmPrompt({
      code,
      title,
      description,
      genre,
      year,
      language,
      quality,
    }),
    {
      parse_mode: 'HTML',
      reply_markup: buildConfirmKeyboard(),
    }
  );

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    if (res.ctx.callbackQuery?.data === 'conv:confirm_yes') {
      await res.ctx.answerCallbackQuery().catch(() => undefined);
      let storageMessageId: number | null;
      try {
        storageMessageId = await conversation.external((outerCtx) =>
          backupTelegramMessage(
            outerCtx.api,
            outerCtx.config.storageChannelId,
            sourceChatId,
            sourceMessageId
          )
        );
      } catch (error) {
        logger.error('Failed to back up movie upload to storage channel', error);
        await res.ctx.reply(TEXTS.admin.draftIntake.backupFailed, { parse_mode: 'HTML' });
        return;
      }
      await conversation.external(() =>
        createMovie({
          code,
          fileId,
          fileType,
          storageMessageId,
          title,
          description,
          genre,
          year,
          language,
          quality,
        })
      );
      await res.ctx.reply(TEXTS.admin.addMovie.saved(code, title), { parse_mode: 'HTML' });
      return;
    }
  }
}

export async function editMovieConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();
  await ctx.reply(TEXTS.admin.editMovie.askCode, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  let movieCode = 0;
  let movieTitle = '';

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const code = res.ctx.message?.text ? parsePositiveInt(res.ctx.message.text) : null;
    if (!code) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidCode, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    const found = await conversation.external(async () => {
      const m = await getMovieByCode(code);
      return m ? { code: m.code, title: m.title } : null;
    });

    if (!found) {
      await res.ctx.reply(TEXTS.admin.editMovie.notFound(code), {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    movieCode = found.code;
    movieTitle = found.title;
    break;
  }

  await ctx.reply(TEXTS.admin.editMovie.selectField(movieTitle, movieCode), {
    parse_mode: 'HTML',
    reply_markup: buildEditFieldKeyboard(),
  });

  type EditableField =
    | 'title'
    | 'description'
    | 'genre'
    | 'year'
    | 'language'
    | 'quality'
    | 'file'
    | 'code'
    | 'collection';

  let selectedField: EditableField | null = null;
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const data = res.ctx.callbackQuery?.data;
    if (data && data.startsWith('conv:field:')) {
      await res.ctx.answerCallbackQuery().catch(() => undefined);
      selectedField = data.replace('conv:field:', '') as EditableField;
      break;
    }
  }

  if (selectedField === 'file') {
    await ctx.reply(TEXTS.admin.editMovie.askNewFile, {
      parse_mode: 'HTML',
      reply_markup: cancelKb,
    });
    while (true) {
      const res = await waitNextOrCancel(conversation);
      if (res.cancelled) return;
      const msg = res.ctx.message;
      if (msg?.video || msg?.document) {
        const newFileId = msg.video ? msg.video.file_id : msg.document!.file_id;
        const newFileType: 'video' | 'document' = msg.video ? 'video' : 'document';
        let storageMessageId: number | null;
        try {
          storageMessageId = await conversation.external((outerCtx) =>
            backupTelegramMessage(
              outerCtx.api,
              outerCtx.config.storageChannelId,
              msg.chat.id,
              msg.message_id
            )
          );
        } catch (error) {
          logger.error('Failed to back up replacement movie upload', error);
          await res.ctx.reply(TEXTS.admin.draftIntake.backupFailed, { parse_mode: 'HTML' });
          continue;
        }
        await conversation.external(() =>
          updateMovie(movieCode, {
            fileId: newFileId,
            fileType: newFileType,
            storageMessageId,
          })
        );
        await res.ctx.reply(TEXTS.admin.editMovie.updated(movieTitle, movieCode), {
          parse_mode: 'HTML',
        });
        return;
      }
      await res.ctx.reply(TEXTS.admin.addMovie.invalidVideo, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
    }
  }

  const fieldLabel = TEXTS.admin.editMovie.fields[selectedField];
  if (selectedField === 'collection') {
    await ctx.reply(TEXTS.admin.editMovie.askCollectionValue, {
      parse_mode: 'HTML',
      reply_markup: cancelKb,
    });
    while (true) {
      const res = await waitNextOrCancel(conversation);
      if (res.cancelled) return;
      const raw = res.ctx.message?.text?.trim();
      if (!raw) continue;

      const collection = raw === '-' ? null : await conversation.external(() => getCollectionByName(raw));
      if (raw !== '-' && !collection) {
        await res.ctx.reply(TEXTS.admin.editMovie.collectionNotFound, {
          parse_mode: 'HTML',
          reply_markup: cancelKb,
        });
        continue;
      }

      await conversation.external(() =>
        updateMovie(movieCode, { collectionId: collection?.id ?? null })
      );
      await res.ctx.reply(TEXTS.admin.editMovie.updated(movieTitle, movieCode), {
        parse_mode: 'HTML',
      });
      return;
    }
  }

  await ctx.reply(TEXTS.admin.editMovie.askNewValue(fieldLabel), {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    const raw = res.ctx.message?.text;
    if (!raw) continue;

    if (selectedField === 'code') {
      const newCode = parsePositiveInt(raw);
      if (!newCode) {
        await res.ctx.reply(TEXTS.admin.addMovie.invalidCode, {
          parse_mode: 'HTML',
          reply_markup: cancelKb,
        });
        continue;
      }
      if (newCode !== movieCode) {
        const exists = await conversation.external(async () => {
          const [movie, series] = await Promise.all([
            getMovieByCode(newCode),
            getSeriesByCode(newCode),
          ]);
          return movie !== null || series !== null;
        });
        if (exists) {
          await res.ctx.reply(TEXTS.admin.addMovie.codeAlreadyExists(newCode), {
            parse_mode: 'HTML',
            reply_markup: cancelKb,
          });
          continue;
        }
      }
      await conversation.external(() => updateMovie(movieCode, { code: newCode }));
      await res.ctx.reply(TEXTS.admin.editMovie.updated(movieTitle, newCode), {
        parse_mode: 'HTML',
      });
      return;
    }

    if (selectedField === 'year') {
      const newYear = parseMovieYear(raw);
      if (!newYear) {
        await res.ctx.reply(TEXTS.admin.addMovie.invalidYear, {
          parse_mode: 'HTML',
          reply_markup: cancelKb,
        });
        continue;
      }
      await conversation.external(() => updateMovie(movieCode, { year: newYear }));
      await res.ctx.reply(TEXTS.admin.editMovie.updated(movieTitle, movieCode), {
        parse_mode: 'HTML',
      });
      return;
    }

    const limits: Record<'title' | 'description' | 'genre' | 'language' | 'quality', [number, number]> = {
      title: [1, 500],
      description: [1, 3000],
      genre: [2, 255],
      language: [2, 128],
      quality: [2, 64],
    };
    const [minLen, maxLen] = limits[selectedField];
    const parsed = normalizeText(raw, minLen, maxLen);
    if (!parsed) {
      await res.ctx.reply(TEXTS.admin.editMovie.askNewValue(fieldLabel), {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    await conversation.external(() => updateMovie(movieCode, { [selectedField]: parsed }));
    const updatedTitle = selectedField === 'title' ? parsed : movieTitle;
    await res.ctx.reply(TEXTS.admin.editMovie.updated(updatedTitle, movieCode), {
      parse_mode: 'HTML',
    });
    return;
  }
}

export async function deleteMovieConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();
  await ctx.reply(TEXTS.admin.deleteMovie.askCode, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  let movieCode = 0;
  let movieTitle = '';

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const code = res.ctx.message?.text ? parsePositiveInt(res.ctx.message.text) : null;
    if (!code) {
      await res.ctx.reply(TEXTS.admin.addMovie.invalidCode, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    const found = await conversation.external(async () => {
      const m = await getMovieByCode(code);
      return m ? { code: m.code, title: m.title } : null;
    });

    if (!found) {
      await res.ctx.reply(TEXTS.admin.editMovie.notFound(code), {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    movieCode = found.code;
    movieTitle = found.title;
    break;
  }

  await ctx.reply(TEXTS.admin.deleteMovie.confirm(movieTitle, movieCode), {
    parse_mode: 'HTML',
    reply_markup: buildConfirmKeyboard(),
  });

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    if (res.ctx.callbackQuery?.data === 'conv:confirm_yes') {
      await res.ctx.answerCallbackQuery().catch(() => undefined);
      await conversation.external(() => deleteMovie(movieCode));
      await res.ctx.reply(TEXTS.admin.deleteMovie.deleted(movieTitle, movieCode), {
        parse_mode: 'HTML',
      });
      return;
    }
  }
}

export async function addChannelConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();
  await ctx.reply(TEXTS.admin.channels.askChatId, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  let chatId = '';
  let title = '';
  let inviteLink = '';

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const raw = res.ctx.message?.text;
    const identifier = raw ? normalizeChannelIdentifier(raw) : null;
    if (!identifier) {
      await res.ctx.reply(TEXTS.admin.channels.askChatId, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    const check = await conversation.external(async (outerCtx) => {
      const verified = await verifyBotIsChannelAdmin(outerCtx.api, identifier);
      if (!verified.ok) {
        return { ok: false as const };
      }
      const existing = await getChannelByChatId(verified.chatId);
      return {
        ok: true as const,
        alreadyExists: existing !== null,
        chatId: verified.chatId,
        title: verified.title,
        inviteLink: verified.inviteLink ?? null,
      };
    });

    if (!check.ok) {
      await res.ctx.reply(TEXTS.admin.channels.botNotAdmin, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    if (check.alreadyExists) {
      await res.ctx.reply(TEXTS.admin.channels.alreadyExists, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    chatId = check.chatId;
    title = check.title;
    inviteLink = check.inviteLink ?? '';
    break;
  }

  if (!inviteLink) {
    await ctx.reply(TEXTS.admin.channels.askInviteLink(title), {
      parse_mode: 'HTML',
      reply_markup: cancelKb,
    });

    while (true) {
      const res = await waitNextOrCancel(conversation);
      if (res.cancelled) return;
      const rawUrl = res.ctx.message?.text?.trim() ?? '';
      if (!isValidUrl(rawUrl)) {
        await res.ctx.reply(TEXTS.admin.channels.invalidInviteLink, {
          parse_mode: 'HTML',
          reply_markup: cancelKb,
        });
        continue;
      }
      inviteLink = rawUrl;
      break;
    }
  }

  await conversation.external(() => addChannel({ chatId, title, inviteLink }));
  await ctx.reply(TEXTS.admin.channels.added(title), { parse_mode: 'HTML' });
}

export async function broadcastConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();
  await ctx.reply(TEXTS.admin.broadcast.askMessage, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  let fromChatId = 0;
  let messageId = 0;
  let isForwarded = false;

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    const msg = res.ctx.message;
    if (!msg) continue;

    fromChatId = msg.chat.id;
    messageId = msg.message_id;
    isForwarded = Boolean(msg.forward_origin);
    break;
  }

  const { totalUsers } = await conversation.external(() => getUserStats());
  await ctx.reply(TEXTS.admin.broadcast.confirm(totalUsers), {
    parse_mode: 'HTML',
    reply_markup: buildConfirmKeyboard(),
  });

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;
    if (res.ctx.callbackQuery?.data === 'conv:confirm_yes') {
      await res.ctx.answerCallbackQuery().catch(() => undefined);
      const adminChatId = res.ctx.chat?.id;
      if (!adminChatId) return;

      const statusMsg = await res.ctx.reply(TEXTS.admin.broadcast.started(totalUsers), {
        parse_mode: 'HTML',
      });

      await conversation.external((outerCtx) => {
        void runBroadcast({
          api: outerCtx.api,
          adminChatId,
          statusMessageId: statusMsg.message_id,
          source: { fromChatId, messageId, isForwarded },
          batchSize: outerCtx.config.broadcastBatchSize,
          delayMs: outerCtx.config.broadcastDelayMs,
        }).catch((err) => {
          logger.error('Background broadcast failed', err);
        });
      });
      return;
    }
  }
}

export async function banUserConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();
  await ctx.reply(TEXTS.admin.ban.askBanId, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  let targetIdStr = '';
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const targetId = res.ctx.message?.text ? parseTelegramId(res.ctx.message.text) : null;
    if (!targetId) {
      await res.ctx.reply(TEXTS.admin.admins.invalidUserId, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    const targetIsAdmin = await conversation.external((outerCtx) =>
      isAdmin(targetId, outerCtx.config.adminIds)
    );
    if (targetIsAdmin) {
      await res.ctx.reply(TEXTS.admin.ban.cannotBanAdmin, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    targetIdStr = targetId.toString();
    break;
  }

  await ctx.reply(TEXTS.admin.ban.askBanReason, {
    parse_mode: 'HTML',
    reply_markup: buildSkipOrCancelKeyboard(),
  });

  let reason: string | null = null;
  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    if (res.ctx.callbackQuery?.data === 'conv:skip') {
      await res.ctx.answerCallbackQuery().catch(() => undefined);
      reason = null;
      break;
    }

    if (res.ctx.message?.text) {
      reason = res.ctx.message.text.trim().slice(0, 500) || null;
      break;
    }
  }

  const actorIdStr = ctx.from?.id ? String(ctx.from.id) : undefined;
  await conversation.external(() =>
    banUser(BigInt(targetIdStr), reason, actorIdStr ? BigInt(actorIdStr) : undefined)
  );
  await ctx.reply(TEXTS.admin.ban.banned(targetIdStr), { parse_mode: 'HTML' });
}

export async function unbanUserConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();
  await ctx.reply(TEXTS.admin.ban.askUnbanId, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const targetId = res.ctx.message?.text ? parseTelegramId(res.ctx.message.text) : null;
    if (!targetId) {
      await res.ctx.reply(TEXTS.admin.admins.invalidUserId, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    const unbanned = await conversation.external(() => unbanUser(targetId));
    if (!unbanned) {
      await res.ctx.reply(TEXTS.admin.ban.notBanned(targetId.toString()), {
        parse_mode: 'HTML',
      });
      return;
    }

    await res.ctx.reply(TEXTS.admin.ban.unbanned(targetId.toString()), {
      parse_mode: 'HTML',
    });
    return;
  }
}

export async function addAdminConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();
  await ctx.reply(TEXTS.admin.admins.askAddId, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const targetId = res.ctx.message?.text ? parseTelegramId(res.ctx.message.text) : null;
    if (!targetId) {
      await res.ctx.reply(TEXTS.admin.admins.invalidUserId, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    const isEnvAdm = await conversation.external((outerCtx) =>
      Promise.resolve(isAdmin(targetId, outerCtx.config.adminIds))
    );
    if (isEnvAdm) {
      await res.ctx.reply(TEXTS.admin.admins.added(targetId.toString()), { parse_mode: 'HTML' });
      return;
    }

    await res.ctx.reply(TEXTS.admin.admins.added(targetId.toString()), { parse_mode: 'HTML' });
    return;
  }
}

export async function removeAdminConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const cancelKb = buildCancelInlineKeyboard();
  await ctx.reply(TEXTS.admin.admins.askRemoveId, {
    parse_mode: 'HTML',
    reply_markup: cancelKb,
  });

  while (true) {
    const res = await waitNextOrCancel(conversation);
    if (res.cancelled) return;

    const targetId = res.ctx.message?.text ? parseTelegramId(res.ctx.message.text) : null;
    if (!targetId) {
      await res.ctx.reply(TEXTS.admin.admins.invalidUserId, {
        parse_mode: 'HTML',
        reply_markup: cancelKb,
      });
      continue;
    }

    const isEnvAdm = await conversation.external((outerCtx) =>
      Promise.resolve(isAdmin(targetId, outerCtx.config.adminIds))
    );
    if (isEnvAdm) {
      await res.ctx.reply(TEXTS.admin.admins.cannotRemoveEnvAdmin, { parse_mode: 'HTML' });
      return;
    }

    await res.ctx.reply(TEXTS.admin.admins.removed(targetId.toString()), { parse_mode: 'HTML' });
    return;
  }
}
