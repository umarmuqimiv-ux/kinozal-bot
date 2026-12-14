import { Composer } from 'grammy';
import type { BotContext } from '../types';
import { upsertUser } from '../services/userService';
import {
  getAllGenres,
  getMoviesByGenre,
  getNewMovies,
  getTopMovies,
  resolveGenreByKey,
  searchMoviesByTitle,
} from '../services/movieService';
import {
  getPublicCollection,
  getPublicEpisode,
  getPublicSeason,
  getPublicSeries,
  listPublicCollectionEntries,
  listPublicCollections,
  listPublicEpisodes,
  listPublicSeries,
} from '../services/catalogService';
import { checkUserSubscription } from '../services/channelService';
import { ensureSubscribed } from '../middlewares/subscription';
import {
  buildGenresKeyboard,
  buildCollectionEntriesKeyboard,
  buildMainMenuKeyboard,
  buildMiniAppLaunchKeyboard,
  buildEpisodesKeyboard,
  buildPaginatedCollectionsKeyboard,
  buildPaginatedMoviesKeyboard,
  buildPaginatedSeriesKeyboard,
  buildSeriesSeasonsKeyboard,
} from '../keyboards/userKeyboards';
import { parsePositiveInt } from '../services/validation';
import { sendMovieByCode } from './movieHelper';
import { TEXTS } from '../texts';

export const userHandlers = new Composer<BotContext>();

async function renderSearchPage(ctx: BotContext, query: string, page: number, edit: boolean) {
  const { items, meta } = await searchMoviesByTitle(query, page, ctx.config.pageSize);
  if (meta.totalItems === 0) {
    const msg = TEXTS.searchNoResults(query);
    if (edit) {
      await ctx.editMessageText(msg, { parse_mode: 'HTML' }).catch(() => undefined);
    } else {
      await ctx.reply(msg, { parse_mode: 'HTML' });
    }
    return;
  }

  const text = TEXTS.searchResultsHeader(query, meta.totalItems, meta.page, meta.totalPages);
  const keyboard = buildPaginatedMoviesKeyboard(items, meta, 'srch');
  if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: keyboard }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: keyboard });
  }
}

async function renderGenrePage(ctx: BotContext, genreKey: string, page: number, edit: boolean) {
  const genreName = await resolveGenreByKey(genreKey);
  if (!genreName) {
    await ctx.answerCallbackQuery({ text: TEXTS.actionExpired }).catch(() => undefined);
    return;
  }

  const { items, meta } = await getMoviesByGenre(genreName, page, ctx.config.pageSize);
  if (meta.totalItems === 0) {
    const msg = TEXTS.noMoviesAvailable;
    if (edit) {
      await ctx.editMessageText(msg, { parse_mode: 'HTML' }).catch(() => undefined);
    } else {
      await ctx.reply(msg, { parse_mode: 'HTML' });
    }
    return;
  }

  const text = TEXTS.genreResultsHeader(genreName, meta.totalItems, meta.page, meta.totalPages);
  const keyboard = buildPaginatedMoviesKeyboard(items, meta, `gnr:${genreKey}`, {
    backCallback: 'genres:list',
  });

  if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: keyboard }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: keyboard });
  }
}

async function renderNewMoviesPage(ctx: BotContext, page: number, edit: boolean) {
  const { items, meta } = await getNewMovies(page, ctx.config.pageSize);
  if (meta.totalItems === 0) {
    const msg = TEXTS.noMoviesAvailable;
    if (edit) {
      await ctx.editMessageText(msg, { parse_mode: 'HTML' }).catch(() => undefined);
    } else {
      await ctx.reply(msg, { parse_mode: 'HTML' });
    }
    return;
  }

  const text = TEXTS.newMoviesHeader(meta.totalItems, meta.page, meta.totalPages);
  const keyboard = buildPaginatedMoviesKeyboard(items, meta, 'new');
  if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: keyboard }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: keyboard });
  }
}

async function renderTopMoviesPage(ctx: BotContext, page: number, edit: boolean) {
  const { items, meta } = await getTopMovies(page, ctx.config.pageSize);
  if (meta.totalItems === 0) {
    const msg = TEXTS.noMoviesAvailable;
    if (edit) {
      await ctx.editMessageText(msg, { parse_mode: 'HTML' }).catch(() => undefined);
    } else {
      await ctx.reply(msg, { parse_mode: 'HTML' });
    }
    return;
  }

  const text = TEXTS.topMoviesHeader(meta.totalItems, meta.page, meta.totalPages);
  const keyboard = buildPaginatedMoviesKeyboard(items, meta, 'top');
  if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: keyboard }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: keyboard });
  }
}

async function sendGenresMenu(ctx: BotContext, edit: boolean) {
  const genres = await getAllGenres();
  if (genres.length === 0) {
    const msg = TEXTS.noGenresAvailable;
    if (edit) {
      await ctx.editMessageText(msg, { parse_mode: 'HTML' }).catch(() => undefined);
    } else {
      await ctx.reply(msg, { parse_mode: 'HTML' });
    }
    return;
  }

  const keyboard = buildGenresKeyboard(genres);
  if (edit) {
    await ctx.editMessageText(TEXTS.selectGenre, { parse_mode: 'HTML', reply_markup: keyboard }).catch(() => undefined);
  } else {
    await ctx.reply(TEXTS.selectGenre, { parse_mode: 'HTML', reply_markup: keyboard });
  }
}

async function renderCollectionsPage(ctx: BotContext, page: number, edit: boolean) {
  const { items, meta } = await listPublicCollections(page, ctx.config.pageSize);
  if (meta.totalItems === 0) {
    if (edit) {
      await ctx.editMessageText(TEXTS.noCollectionsAvailable).catch(() => undefined);
    } else {
      await ctx.reply(TEXTS.noCollectionsAvailable);
    }
    return;
  }

  const text = TEXTS.collectionsHeader(meta.totalItems, meta.page, meta.totalPages);
  const replyMarkup = buildPaginatedCollectionsKeyboard(items, meta);
  if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: replyMarkup }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  }
}

async function renderCollectionPage(
  ctx: BotContext,
  collectionId: number,
  page: number,
  edit: boolean
) {
  const collection = await getPublicCollection(collectionId);
  if (!collection) {
    await ctx.reply(TEXTS.actionExpired);
    return;
  }
  const { items, meta } = await listPublicCollectionEntries(
    collectionId,
    page,
    ctx.config.pageSize
  );
  const text = TEXTS.collectionItemsHeader(
    collection.name,
    meta.totalItems,
    meta.page,
    meta.totalPages
  );
  const replyMarkup = buildCollectionEntriesKeyboard(items, meta, collectionId);
  if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: replyMarkup }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  }
}

async function renderSeriesPage(ctx: BotContext, page: number, edit: boolean) {
  const { items, meta } = await listPublicSeries(page, ctx.config.pageSize);
  if (meta.totalItems === 0) {
    if (edit) {
      await ctx.editMessageText(TEXTS.noSeriesAvailable).catch(() => undefined);
    } else {
      await ctx.reply(TEXTS.noSeriesAvailable);
    }
    return;
  }
  const text = TEXTS.seriesListHeader(meta.totalItems, meta.page, meta.totalPages);
  const replyMarkup = buildPaginatedSeriesKeyboard(items, meta);
  if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: replyMarkup }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  }
}

async function renderSeriesDetails(ctx: BotContext, seriesId: number, edit: boolean) {
  const series = await getPublicSeries(seriesId);
  if (!series) {
    await ctx.reply(TEXTS.actionExpired);
    return;
  }

  const text =
    series.seasons.length === 0
      ? TEXTS.seriesHasNoSeasons(series.title, series.code)
      : TEXTS.seriesDetails(series.title, series.code, series.seasons.length);
  const replyMarkup = buildSeriesSeasonsKeyboard(series.seasons);
  if (series.posterFileId) {
    await ctx.replyWithPhoto(series.posterFileId, {
      caption: text,
      parse_mode: 'HTML',
      reply_markup: replyMarkup,
    });
  } else if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: replyMarkup }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  }
}

async function renderEpisodesPage(
  ctx: BotContext,
  seasonId: number,
  page: number,
  edit: boolean
) {
  const season = await getPublicSeason(seasonId);
  if (!season) {
    await ctx.reply(TEXTS.actionExpired);
    return;
  }
  const { items, meta } = await listPublicEpisodes(seasonId, page, ctx.config.pageSize);
  if (meta.totalItems === 0) {
    if (edit) {
      await ctx.editMessageText(TEXTS.noEpisodesAvailable).catch(() => undefined);
    } else {
      await ctx.reply(TEXTS.noEpisodesAvailable);
    }
    return;
  }

  const text = TEXTS.catalog.episodesHeader(
    season.series.title,
    season.number,
    meta.totalItems,
    meta.page,
    meta.totalPages
  );
  const replyMarkup = buildEpisodesKeyboard(items, meta, season.id, season.seriesId);
  if (edit) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: replyMarkup }).catch(() => undefined);
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  }
}

async function sendEpisode(ctx: BotContext, episodeId: number) {
  const episode = await getPublicEpisode(episodeId);
  if (!episode) {
    await ctx.reply(TEXTS.actionExpired);
    return;
  }
  const caption = TEXTS.catalog.episodeCaption(
    episode.season.series.title,
    episode.season.number,
    episode.number
  );
  if (episode.fileType === 'video') {
    await ctx.replyWithVideo(episode.fileId, { caption, parse_mode: 'HTML' });
  } else {
    await ctx.replyWithDocument(episode.fileId, { caption, parse_mode: 'HTML' });
  }
}

// /start command with optional movie_<code> deep link
userHandlers.command('start', async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  await upsertUser({
    id: BigInt(from.id),
    username: from.username ?? null,
    firstName: from.first_name,
  });

  ctx.session.awaitingSearchQuery = false;

  const payload = typeof ctx.match === 'string' ? ctx.match.trim() : '';
  const deepLinkMatch = payload.match(/^movie_(\d+)$/);
  if (deepLinkMatch) {
    const code = parsePositiveInt(deepLinkMatch[1]);
    if (code) {
      ctx.session.pendingDeepLinkCode = code;
    }
  }

  await ctx.reply(TEXTS.welcome(from.first_name), {
    parse_mode: 'HTML',
    reply_markup: buildMainMenuKeyboard(),
  });

  if (ctx.config.webappUrl) {
    await ctx.reply(TEXTS.miniApp.openPrompt, {
      parse_mode: 'HTML',
      reply_markup: buildMiniAppLaunchKeyboard(ctx.config.webappUrl),
    });
  }

  const subscribed = await ensureSubscribed(ctx);
  if (subscribed && ctx.session.pendingDeepLinkCode) {
    const pendingCode = ctx.session.pendingDeepLinkCode;
    ctx.session.pendingDeepLinkCode = undefined;
    await sendMovieByCode(ctx, pendingCode);
  }
});

// Subscription verification callback
userHandlers.callbackQuery('check_sub', async (ctx) => {
  const userId = ctx.from?.id;
  if (!userId) return;

  const result = await checkUserSubscription(ctx.api, BigInt(userId));
  if (!result.isSubscribed) {
    await ctx.answerCallbackQuery({
      text: TEXTS.subscriptionNotComplete,
      show_alert: true,
    });
    return;
  }

  await ctx.answerCallbackQuery();
  await ctx.editMessageText(TEXTS.subscriptionVerified, { parse_mode: 'HTML' }).catch(() => undefined);

  if (ctx.session.pendingDeepLinkCode) {
    const pendingCode = ctx.session.pendingDeepLinkCode;
    ctx.session.pendingDeepLinkCode = undefined;
    await sendMovieByCode(ctx, pendingCode);
  }
});

// Help command & button
userHandlers.command('help', async (ctx) => {
  ctx.session.awaitingSearchQuery = false;
  await ctx.reply(TEXTS.help, { parse_mode: 'HTML' });
});

userHandlers.hears(TEXTS.buttons.help, async (ctx) => {
  ctx.session.awaitingSearchQuery = false;
  await ctx.reply(TEXTS.help, { parse_mode: 'HTML' });
});

// Search trigger
userHandlers.command('search', async (ctx) => {
  const query = typeof ctx.match === 'string' ? ctx.match.trim() : '';
  if (!query) {
    ctx.session.awaitingSearchQuery = true;
    await ctx.reply(TEXTS.enterSearchQuery, { parse_mode: 'HTML' });
    return;
  }
  if (query.length < 2) {
    await ctx.reply(TEXTS.searchQueryTooShort, { parse_mode: 'HTML' });
    return;
  }
  ctx.session.awaitingSearchQuery = false;
  ctx.session.lastSearchQuery = query;
  await renderSearchPage(ctx, query, 1, false);
});

userHandlers.hears(TEXTS.buttons.searchByName, async (ctx) => {
  ctx.session.awaitingSearchQuery = true;
  await ctx.reply(TEXTS.enterSearchQuery, { parse_mode: 'HTML' });
});

// Genres, New, Top buttons
userHandlers.hears(TEXTS.buttons.genres, async (ctx) => {
  ctx.session.awaitingSearchQuery = false;
  await sendGenresMenu(ctx, false);
});

userHandlers.hears(TEXTS.buttons.collections, async (ctx) => {
  ctx.session.awaitingSearchQuery = false;
  await renderCollectionsPage(ctx, 1, false);
});

userHandlers.hears(TEXTS.buttons.series, async (ctx) => {
  ctx.session.awaitingSearchQuery = false;
  await renderSeriesPage(ctx, 1, false);
});

userHandlers.hears(TEXTS.buttons.newMovies, async (ctx) => {
  ctx.session.awaitingSearchQuery = false;
  await renderNewMoviesPage(ctx, 1, false);
});

userHandlers.hears(TEXTS.buttons.topMovies, async (ctx) => {
  ctx.session.awaitingSearchQuery = false;
  await renderTopMoviesPage(ctx, 1, false);
});

// Inline pagination & selection callbacks
userHandlers.callbackQuery('genres:list', async (ctx) => {
  await ctx.answerCallbackQuery();
  await sendGenresMenu(ctx, true);
});

userHandlers.callbackQuery(/^cols:(\d+)$/, async (ctx) => {
  const page = parsePositiveInt(ctx.match[1]);
  await ctx.answerCallbackQuery();
  if (page) await renderCollectionsPage(ctx, page, true);
});

userHandlers.callbackQuery(/^col:(\d+):(\d+)$/, async (ctx) => {
  const collectionId = parsePositiveInt(ctx.match[1]);
  const page = parsePositiveInt(ctx.match[2]);
  await ctx.answerCallbackQuery();
  if (collectionId && page) {
    await renderCollectionPage(ctx, collectionId, page, true);
  }
});

userHandlers.callbackQuery(/^coi:(\d+):(\d+)$/, async (ctx) => {
  const collectionId = parsePositiveInt(ctx.match[1]);
  const page = parsePositiveInt(ctx.match[2]);
  await ctx.answerCallbackQuery();
  if (collectionId && page) {
    await renderCollectionPage(ctx, collectionId, page, true);
  }
});

userHandlers.callbackQuery(/^series:(\d+)$/, async (ctx) => {
  const page = parsePositiveInt(ctx.match[1]);
  await ctx.answerCallbackQuery();
  if (page) await renderSeriesPage(ctx, page, true);
});

userHandlers.callbackQuery(/^ser:(\d+)$/, async (ctx) => {
  const seriesId = parsePositiveInt(ctx.match[1]);
  await ctx.answerCallbackQuery();
  if (seriesId) await renderSeriesDetails(ctx, seriesId, true);
});

userHandlers.callbackQuery(/^sea:(\d+):(\d+)$/, async (ctx) => {
  const seasonId = parsePositiveInt(ctx.match[1]);
  const page = parsePositiveInt(ctx.match[2]);
  await ctx.answerCallbackQuery();
  if (seasonId && page) await renderEpisodesPage(ctx, seasonId, page, false);
});

userHandlers.callbackQuery(/^eps:(\d+):(\d+)$/, async (ctx) => {
  const seasonId = parsePositiveInt(ctx.match[1]);
  const page = parsePositiveInt(ctx.match[2]);
  await ctx.answerCallbackQuery();
  if (seasonId && page) await renderEpisodesPage(ctx, seasonId, page, true);
});

userHandlers.callbackQuery(/^ep:(\d+)$/, async (ctx) => {
  const episodeId = parsePositiveInt(ctx.match[1]);
  await ctx.answerCallbackQuery();
  if (episodeId) await sendEpisode(ctx, episodeId);
});

userHandlers.callbackQuery(/^gnr:([a-f0-9]+):(\d+)$/, async (ctx) => {
  const genreKey = ctx.match[1];
  const page = Number(ctx.match[2]);
  await ctx.answerCallbackQuery();
  await renderGenrePage(ctx, genreKey, page, true);
});

userHandlers.callbackQuery(/^new:(\d+)$/, async (ctx) => {
  const page = Number(ctx.match[1]);
  await ctx.answerCallbackQuery();
  await renderNewMoviesPage(ctx, page, true);
});

userHandlers.callbackQuery(/^top:(\d+)$/, async (ctx) => {
  const page = Number(ctx.match[1]);
  await ctx.answerCallbackQuery();
  await renderTopMoviesPage(ctx, page, true);
});

userHandlers.callbackQuery(/^srch:(\d+)$/, async (ctx) => {
  const page = Number(ctx.match[1]);
  const query = ctx.session.lastSearchQuery;
  if (!query) {
    await ctx.answerCallbackQuery({ text: TEXTS.actionExpired, show_alert: true });
    return;
  }
  await ctx.answerCallbackQuery();
  await renderSearchPage(ctx, query, page, true);
});

userHandlers.callbackQuery(/^mov:(\d+)$/, async (ctx) => {
  const code = parsePositiveInt(ctx.match[1]);
  await ctx.answerCallbackQuery();
  if (!code) return;
  await sendMovieByCode(ctx, code);
});

// Text message: either search query or movie code
userHandlers.on('message:text', async (ctx) => {
  const text = ctx.message.text.trim();
  if (text.startsWith('/')) return;

  if (ctx.session.awaitingSearchQuery) {
    if (text.length < 2) {
      await ctx.reply(TEXTS.searchQueryTooShort, { parse_mode: 'HTML' });
      return;
    }
    ctx.session.awaitingSearchQuery = false;
    ctx.session.lastSearchQuery = text;
    await renderSearchPage(ctx, text, 1, false);
    return;
  }

  const code = parsePositiveInt(text);
  if (code !== null) {
    await sendMovieByCode(ctx, code);
    return;
  }

  await ctx.reply(TEXTS.unknownInput, { parse_mode: 'HTML' });
});
