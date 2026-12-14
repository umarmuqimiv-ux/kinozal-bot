import type { BaseContext, BotConversation } from '../types';
import {
  createCollection,
  createEpisode,
  createSeason,
  createSeries,
  deleteCollection,
  deleteEpisode,
  deleteSeason,
  deleteSeries,
  getAdminEpisode,
  getAdminSeason,
  getAdminSeriesByCode,
  getCollectionByName,
  getSeriesByCode,
  renameCollection,
  setMovieCollection,
  setSeriesCollection,
} from '../services/catalogService';
import { getMovieByCode } from '../services/movieService';
import { backupTelegramMessage } from '../services/storageService';
import { logger } from '../services/logger';
import {
  buildCancelInlineKeyboard,
  buildCatalogItemKindKeyboard,
  buildConfirmKeyboard,
  buildSkipOrCancelKeyboard,
} from '../keyboards/adminKeyboards';
import { normalizeText, parsePositiveInt } from '../services/validation';
import { TEXTS } from '../texts';
import { waitNextOrCancel } from './adminConversations';

async function askMessage(
  conversation: BotConversation,
  ctx: BaseContext,
  prompt: string,
  invalid: string,
  minLength: number,
  maxLength: number
): Promise<string | null> {
  await ctx.reply(prompt, {
    parse_mode: 'HTML',
    reply_markup: buildCancelInlineKeyboard(),
  });
  while (true) {
    const result = await waitNextOrCancel(conversation);
    if (result.cancelled) return null;
    const value = result.ctx.message?.text
      ? normalizeText(result.ctx.message.text, minLength, maxLength)
      : null;
    if (value) return value;
    await result.ctx.reply(invalid, {
      parse_mode: 'HTML',
      reply_markup: buildCancelInlineKeyboard(),
    });
  }
}

async function askPositiveNumber(
  conversation: BotConversation,
  ctx: BaseContext,
  prompt: string,
  invalid: string
): Promise<number | null> {
  await ctx.reply(prompt, {
    parse_mode: 'HTML',
    reply_markup: buildCancelInlineKeyboard(),
  });
  while (true) {
    const result = await waitNextOrCancel(conversation);
    if (result.cancelled) return null;
    const value = result.ctx.message?.text
      ? parsePositiveInt(result.ctx.message.text)
      : null;
    if (value) return value;
    await result.ctx.reply(invalid, {
      parse_mode: 'HTML',
      reply_markup: buildCancelInlineKeyboard(),
    });
  }
}

async function askItemKind(conversation: BotConversation, ctx: BaseContext) {
  await ctx.reply(TEXTS.admin.catalog.askItemKind, {
    reply_markup: buildCatalogItemKindKeyboard(),
  });
  while (true) {
    const result = await waitNextOrCancel(conversation);
    if (result.cancelled) return null;
    const data = result.ctx.callbackQuery?.data;
    if (data === 'conv:item_kind:movie' || data === 'conv:item_kind:series') {
      await result.ctx.answerCallbackQuery().catch(() => undefined);
      return data.endsWith('movie') ? 'movie' : 'series';
    }
  }
}

async function confirmAction(
  conversation: BotConversation,
  ctx: BaseContext,
  prompt: string
): Promise<boolean | null> {
  await ctx.reply(prompt, {
    parse_mode: 'HTML',
    reply_markup: buildConfirmKeyboard(),
  });
  while (true) {
    const result = await waitNextOrCancel(conversation);
    if (result.cancelled) return false;
    if (result.ctx.callbackQuery?.data === 'conv:confirm_yes') {
      await result.ctx.answerCallbackQuery().catch(() => undefined);
      return true;
    }
  }
}

async function askCollection(
  conversation: BotConversation,
  ctx: BaseContext,
  prompt: string
) {
  const name = await askMessage(
    conversation,
    ctx,
    prompt,
    TEXTS.admin.catalog.invalidCollectionName,
    1,
    255
  );
  if (!name) return null;
  const collection = await conversation.external(() => getCollectionByName(name));
  if (!collection) {
    await ctx.reply(TEXTS.admin.catalog.collectionNotFound(name), {
      parse_mode: 'HTML',
    });
    return null;
  }
  return collection;
}

export async function addSeriesConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const title = await askMessage(
    conversation,
    ctx,
    TEXTS.admin.catalog.addSeriesTitle,
    TEXTS.admin.catalog.invalidSeriesTitle,
    1,
    500
  );
  if (!title) return;

  await ctx.reply(TEXTS.admin.catalog.askPoster, {
    parse_mode: 'HTML',
    reply_markup: buildSkipOrCancelKeyboard(),
  });
  let posterFileId: string | null = null;
  while (true) {
    const result = await waitNextOrCancel(conversation);
    if (result.cancelled) return;
    if (result.ctx.callbackQuery?.data === 'conv:skip') {
      await result.ctx.answerCallbackQuery().catch(() => undefined);
      break;
    }
    const photo = result.ctx.message?.photo;
    if (photo?.length) {
      posterFileId = photo[photo.length - 1].file_id;
      break;
    }
    await result.ctx.reply(TEXTS.admin.catalog.invalidPoster, {
      parse_mode: 'HTML',
      reply_markup: buildSkipOrCancelKeyboard(),
    });
  }

  const series = await conversation.external(() => createSeries({ title, posterFileId }));
  await ctx.reply(TEXTS.admin.catalog.seriesCreated(series.title, series.code), {
    parse_mode: 'HTML',
  });
}

export async function addSeasonConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  while (true) {
    const code = await askPositiveNumber(
      conversation,
      ctx,
      TEXTS.admin.catalog.askSeriesCode,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!code) return;
    const series = await conversation.external(() => getAdminSeriesByCode(code));
    if (!series) {
      await ctx.reply(TEXTS.admin.catalog.seriesNotFound(code), { parse_mode: 'HTML' });
      continue;
    }

    while (true) {
      const number = await askPositiveNumber(
        conversation,
        ctx,
        TEXTS.admin.catalog.askSeasonNumber,
        TEXTS.admin.addMovie.invalidCode
      );
      if (!number) return;
      const existing = await conversation.external(() => getAdminSeason(series.id, number));
      if (existing) {
        await ctx.reply(TEXTS.admin.catalog.seasonExists(series.title, number), {
          parse_mode: 'HTML',
        });
        continue;
      }
      await conversation.external(() => createSeason(series.id, number));
      await ctx.reply(TEXTS.admin.catalog.seasonCreated(series.title, number), {
        parse_mode: 'HTML',
      });
      return;
    }
  }
}

export async function addEpisodeConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  while (true) {
    const code = await askPositiveNumber(
      conversation,
      ctx,
      TEXTS.admin.catalog.askSeriesCode,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!code) return;
    const series = await conversation.external(() => getAdminSeriesByCode(code));
    if (!series) {
      await ctx.reply(TEXTS.admin.catalog.seriesNotFound(code), { parse_mode: 'HTML' });
      continue;
    }

    const seasonNumber = await askPositiveNumber(
      conversation,
      ctx,
      TEXTS.admin.catalog.askSeasonNumber,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!seasonNumber) return;
    const season = await conversation.external(() => getAdminSeason(series.id, seasonNumber));
    if (!season) {
      await ctx.reply(TEXTS.admin.catalog.seasonNotFound(series.title, seasonNumber), {
        parse_mode: 'HTML',
      });
      continue;
    }

    const episodeNumber = await askPositiveNumber(
      conversation,
      ctx,
      TEXTS.admin.catalog.askEpisodeNumber,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!episodeNumber) return;
    const existing = await conversation.external(() =>
      getAdminEpisode(season.id, episodeNumber)
    );
    if (existing) {
      await ctx.reply(TEXTS.admin.catalog.episodeExists(episodeNumber), {
        parse_mode: 'HTML',
      });
      continue;
    }

    await ctx.reply(TEXTS.admin.catalog.askEpisodeVideo, {
      parse_mode: 'HTML',
      reply_markup: buildCancelInlineKeyboard(),
    });
    while (true) {
      const result = await waitNextOrCancel(conversation);
      if (result.cancelled) return;
      const message = result.ctx.message;
      const video = message?.video;
      const document = message?.document;
      const isVideoDocument =
        document?.mime_type?.startsWith('video/') ||
        /\.(mp4|mkv|avi|mov|webm|m4v)$/i.test(document?.file_name ?? '');
      if (!video && !(document && isVideoDocument)) {
        await result.ctx.reply(TEXTS.admin.catalog.invalidEpisodeVideo, {
          parse_mode: 'HTML',
          reply_markup: buildCancelInlineKeyboard(),
        });
        continue;
      }

      const fileId = video?.file_id ?? document!.file_id;
      const fileType: 'video' | 'document' = video ? 'video' : 'document';
      let storageMessageId: number | null;
      try {
        storageMessageId = await conversation.external((outerCtx) =>
          backupTelegramMessage(
            outerCtx.api,
            outerCtx.config.storageChannelId,
            message!.chat.id,
            message!.message_id
          )
        );
      } catch (error) {
        logger.error('Failed to back up episode upload to storage channel', error);
        await result.ctx.reply(TEXTS.admin.draftIntake.backupFailed, {
          parse_mode: 'HTML',
        });
        return;
      }

      await conversation.external(() =>
        createEpisode({
          seasonId: season.id,
          number: episodeNumber,
          fileId,
          fileType,
          storageMessageId,
          duration: video?.duration ?? null,
        })
      );
      await result.ctx.reply(
        TEXTS.admin.catalog.episodeCreated(series.title, seasonNumber, episodeNumber),
        { parse_mode: 'HTML' }
      );
      return;
    }
  }
}

export async function collectionManagementConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const action = ctx.callbackQuery?.data?.replace('adm:collection_', '');

  if (action === 'create') {
    while (true) {
      const name = await askMessage(
        conversation,
        ctx,
        TEXTS.admin.catalog.askCollectionName,
        TEXTS.admin.catalog.invalidCollectionName,
        1,
        255
      );
      if (!name) return;
      if (await conversation.external(() => getCollectionByName(name))) {
        await ctx.reply(TEXTS.admin.catalog.collectionAlreadyExists, { parse_mode: 'HTML' });
        continue;
      }
      const collection = await conversation.external(() => createCollection(name));
      await ctx.reply(TEXTS.admin.catalog.collectionCreated(collection.name), {
        parse_mode: 'HTML',
      });
      return;
    }
  }

  if (action === 'rename') {
    const collection = await askCollection(
      conversation,
      ctx,
      TEXTS.admin.catalog.askCollectionName
    );
    if (!collection) return;
    const name = await askMessage(
      conversation,
      ctx,
      TEXTS.admin.catalog.askNewCollectionName,
      TEXTS.admin.catalog.invalidCollectionName,
      1,
      255
    );
    if (!name) return;
    const duplicate = await conversation.external(() => getCollectionByName(name));
    if (duplicate && duplicate.id !== collection.id) {
      await ctx.reply(TEXTS.admin.catalog.collectionAlreadyExists, { parse_mode: 'HTML' });
      return;
    }
    const renamed = await conversation.external(() => renameCollection(collection.id, name));
    await ctx.reply(TEXTS.admin.catalog.collectionRenamed(renamed.name), {
      parse_mode: 'HTML',
    });
    return;
  }

  if (action === 'add' || action === 'remove') {
    const prompt =
      action === 'add'
        ? TEXTS.admin.catalog.askCollectionForItem
        : TEXTS.admin.catalog.askCollectionForRemoval;
    const collection = await askCollection(conversation, ctx, prompt);
    if (!collection) return;
    const kind = await askItemKind(conversation, ctx);
    if (!kind) return;
    const code = await askPositiveNumber(
      conversation,
      ctx,
      action === 'add' ? TEXTS.admin.catalog.askItemCode : TEXTS.admin.catalog.askItemToRemove,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!code) return;

    if (kind === 'movie') {
      const movie = await conversation.external(() => getMovieByCode(code));
      if (!movie) {
        await ctx.reply(TEXTS.admin.editMovie.notFound(code), { parse_mode: 'HTML' });
        return;
      }
      if (action === 'remove' && movie.collectionId !== collection.id) {
        await ctx.reply(TEXTS.admin.catalog.itemNotInCollection, { parse_mode: 'HTML' });
        return;
      }
      await conversation.external(() =>
        setMovieCollection(code, action === 'add' ? collection.id : null)
      );
      await ctx.reply(
        action === 'add'
          ? TEXTS.admin.catalog.itemAdded(movie.title, collection.name)
          : TEXTS.admin.catalog.itemRemoved(movie.title),
        { parse_mode: 'HTML' }
      );
      return;
    }

    const series = await conversation.external(() => getSeriesByCode(code));
    if (!series) {
      await ctx.reply(TEXTS.admin.catalog.seriesNotFound(code), { parse_mode: 'HTML' });
      return;
    }
    if (action === 'remove' && series.collectionId !== collection.id) {
      await ctx.reply(TEXTS.admin.catalog.itemNotInCollection, { parse_mode: 'HTML' });
      return;
    }
    await conversation.external(() =>
      setSeriesCollection(code, action === 'add' ? collection.id : null)
    );
    await ctx.reply(
      action === 'add'
        ? TEXTS.admin.catalog.itemAdded(series.title, collection.name)
        : TEXTS.admin.catalog.itemRemoved(series.title),
      { parse_mode: 'HTML' }
    );
    return;
  }

  if (action === 'delete') {
    const collection = await askCollection(
      conversation,
      ctx,
      TEXTS.admin.catalog.askCollectionToDelete
    );
    if (!collection) return;
    const confirmed = await confirmAction(
      conversation,
      ctx,
      TEXTS.admin.catalog.confirmDeleteCollection(collection.name)
    );
    if (!confirmed) return;
    await conversation.external(() => deleteCollection(collection.id));
    await ctx.reply(TEXTS.admin.catalog.collectionDeleted(collection.name), {
      parse_mode: 'HTML',
    });
  }
}

export async function deleteCatalogConversation(
  conversation: BotConversation,
  ctx: BaseContext
): Promise<void> {
  const action = ctx.callbackQuery?.data?.replace('adm:delete_', '');
  if (action === 'series') {
    const code = await askPositiveNumber(
      conversation,
      ctx,
      TEXTS.admin.catalog.askSeriesCode,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!code) return;
    const series = await conversation.external(() => getAdminSeriesByCode(code));
    if (!series) {
      await ctx.reply(TEXTS.admin.catalog.seriesNotFound(code), { parse_mode: 'HTML' });
      return;
    }
    if (
      !(await confirmAction(
        conversation,
        ctx,
        TEXTS.admin.catalog.deleteSeries(series.title, series.code)
      ))
    ) {
      return;
    }
    await conversation.external(() => deleteSeries(series.id));
    await ctx.reply(TEXTS.admin.catalog.deleted);
    return;
  }

  if (action === 'season' || action === 'episode') {
    const code = await askPositiveNumber(
      conversation,
      ctx,
      TEXTS.admin.catalog.askSeriesCode,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!code) return;
    const series = await conversation.external(() => getAdminSeriesByCode(code));
    if (!series) {
      await ctx.reply(TEXTS.admin.catalog.seriesNotFound(code), { parse_mode: 'HTML' });
      return;
    }

    const seasonNumber = await askPositiveNumber(
      conversation,
      ctx,
      TEXTS.admin.catalog.askSeasonNumber,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!seasonNumber) return;
    const season = await conversation.external(() => getAdminSeason(series.id, seasonNumber));
    if (!season) {
      await ctx.reply(TEXTS.admin.catalog.seasonNotFound(series.title, seasonNumber), {
        parse_mode: 'HTML',
      });
      return;
    }

    if (action === 'season') {
      if (
        !(await confirmAction(
          conversation,
          ctx,
          TEXTS.admin.catalog.deleteSeason(series.title, seasonNumber)
        ))
      ) {
        return;
      }
      await conversation.external(() => deleteSeason(season.id));
      await ctx.reply(TEXTS.admin.catalog.deleted);
      return;
    }

    const episodeNumber = await askPositiveNumber(
      conversation,
      ctx,
      TEXTS.admin.catalog.askEpisodeNumber,
      TEXTS.admin.addMovie.invalidCode
    );
    if (!episodeNumber) return;
    const episode = await conversation.external(() =>
      getAdminEpisode(season.id, episodeNumber)
    );
    if (!episode) {
      await ctx.reply(TEXTS.admin.catalog.episodeNotFound(episodeNumber), {
        parse_mode: 'HTML',
      });
      return;
    }
    if (
      !(await confirmAction(
        conversation,
        ctx,
        TEXTS.admin.catalog.deleteEpisode(series.title, seasonNumber, episodeNumber)
      ))
    ) {
      return;
    }
    await conversation.external(() => deleteEpisode(episode.id));
    await ctx.reply(TEXTS.admin.catalog.deleted);
  }
}
