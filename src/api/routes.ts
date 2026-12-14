import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { InputFile, type Bot } from 'grammy';
import type { AppConfig } from '../config';
import type { BotContext } from '../types';
import { createAdminOnlyApiMiddleware, createTelegramAuthMiddleware } from './middleware';
import {
  deleteMovieById,
  createDraftMovieFromBot,
  getDailyActivityStats,
  getHomeFeed,
  getMovieByCode,
  getMovieById,
  getMovieStats,
  getUserFavorites,
  getUserWatchHistory,
  isMovieFavorited,
  isMovieWatched,
  listAdminMovies,
  queryPublishedMovies,
  recordMovieWatch,
  serializeMovie,
  toggleFavorite,
  updateMovieById,
} from '../services/movieService';
import {
  addChannel,
  checkUserSubscription,
  getChannelByChatId,
  listChannels,
  removeChannel,
  verifyBotIsChannelAdmin,
} from '../services/channelService';
import { banUser, isEnvAdmin, listRecentUsers, unbanUser } from '../services/adminService';
import { getUserStats } from '../services/userService';
import { getPosterFromTelegram, uploadPosterToTelegram } from '../services/posterService';
import { runMiniAppBroadcast } from '../services/broadcastService';
import { buildMovieShareKeyboard } from '../keyboards/userKeyboards';
import { normalizeChannelIdentifier } from '../services/validation';
import { logger } from '../services/logger';
import { TEXTS } from '../texts';
import {
  createEpisode,
  createSeason,
  createCollection,
  createSeries,
  addMovieToCollection,
  addSeriesToCollection,
  deleteEpisode,
  deleteCollection,
  deleteSeason,
  deleteSeries,
  getAdminEpisode,
  getAdminEpisodeById,
  getAdminCollectionContents,
  getAdminSeason,
  getAdminSeasonById,
  getAdminSeriesById,
  getCollectionByName,
  getPublicCollection,
  getPublicEpisode,
  getPublicSeason,
  getPublicSeries,
  getSeriesByCode,
  listAdminSeries,
  listAdminCollections,
  listPublicCollectionEntries,
  listPublicCollections,
  listPublicEpisodes,
  listPublicSeries,
  searchPublicCatalog,
  recordEpisodeWatch,
  getUserCatalogProgress,
  renameCollection,
  removeMovieFromCollection,
  removeSeriesFromCollection,
  updateSeriesById,
  updateSeasonById,
  updateEpisodeById,
} from '../services/catalogService';

class UploadValidationError extends Error {
  public readonly status = 400;
}

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new UploadValidationError('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin.'));
    }
  },
});

const uploadVideoMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype.startsWith('video/') ||
      /\.(mp4|mkv|avi|mov|webm|m4v)$/i.test(file.originalname)
    ) {
      cb(null, true);
    } else {
      cb(new UploadValidationError('Faqat video fayl yuklash mumkin.'));
    }
  },
});

const moviesQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  genre: z.string().trim().max(100).optional(),
  year: z.coerce.number().int().min(1888).max(2100).optional(),
  language: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'top']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(40).default(16),
});

const updateMovieSchema = z.object({
  code: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(1).max(500).optional(),
  description: z.string().trim().max(4000).optional(),
  genre: z.string().trim().min(1).max(255).optional(),
  year: z.coerce.number().int().min(1888).max(2100).optional(),
  language: z.string().trim().min(1).max(128).optional(),
  quality: z.string().trim().min(1).max(64).optional(),
  duration: z.coerce.number().int().min(1).max(1000).nullable().optional(),
  posterFileId: z.string().trim().min(5).max(512).nullable().optional(),
  videoUrl: z
    .string()
    .trim()
    .url()
    .max(1024)
    .refine((value) => value.startsWith('https://'), 'Video havolasi HTTPS bo‘lishi kerak.')
    .nullable()
    .or(z.literal(''))
    .optional(),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  collectionId: z.number().int().positive().nullable().optional(),
  collectionIds: z.array(z.number().int().positive()).max(100).optional(),
});

const banUserSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

const addChannelSchema = z.object({
  identifier: z.string().trim().min(3).max(255),
  inviteLink: z.string().trim().url().max(512).optional().or(z.literal('')),
});

const broadcastSchema = z.object({
  text: z.string().trim().max(4000).default(''),
});

const collectionSchema = z.object({
  name: z.string().trim().min(1).max(255),
  coverFileId: z.string().trim().min(5).max(512).nullable().optional(),
});

const collectionItemSchema = z.object({
  kind: z.enum(['movie', 'series']),
  code: z.coerce.number().int().positive(),
});

const createSeriesSchema = z.object({
  title: z.string().trim().min(1).max(500),
  description: z.string().trim().max(4000).optional(),
  aliases: z.array(z.string().trim().min(1).max(255)).max(30).optional(),
  posterFileId: z.string().trim().min(5).max(512).nullable().optional(),
});

const updateSeriesSchema = createSeriesSchema.partial();

const seasonSchema = z.object({
  number: z.coerce.number().int().min(1).max(1000),
});

const episodeUpdateSchema = z.object({
  number: z.coerce.number().int().min(1).max(10000),
  title: z.string().trim().min(1).max(500),
});

const episodeSchema = z.object({
  number: z.coerce.number().int().min(1).max(10000),
  title: z.string().trim().min(1).max(500),
  sourceMovieId: z.coerce.number().int().positive(),
});

function parseIdParam(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function createApiRouter(bot: Bot<BotContext>, config: AppConfig): Router {
  const router = Router();
  const auth = createTelegramAuthMiddleware(config);
  const adminOnly = createAdminOnlyApiMiddleware(config);

  // Health endpoint
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'kinozal' });
  });

  // Cached Telegram poster proxy (opaque fileId acts as capability token)
  router.get('/posters/:fileId', async (req: Request, res: Response) => {
    const fileId = req.params.fileId;
    if (typeof fileId !== 'string' || !/^[A-Za-z0-9_-]{10,512}$/.test(fileId)) {
      res.status(400).json({ error: 'Invalid fileId' });
      return;
    }

    try {
      const { buffer, contentType } = await getPosterFromTelegram(config.botToken, bot.api, fileId);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    } catch (err) {
      logger.warn('Failed to serve Telegram poster', {
        fileId,
        error: err instanceof Error ? err.message : String(err),
      });
      res.status(502).json({ error: 'Posterni Telegramdan yuklab bo‘lmadi.' });
    }
  });

  // All remaining routes require verified Telegram initData
  router.use(auth);

  // Current user profile & subscription state
  router.get('/me', async (req: Request, res: Response) => {
    const user = req.tgUser!;
    const subscription = user.isAdmin
      ? { isSubscribed: true, missingChannels: [] }
      : await checkUserSubscription(bot.api, user.id);

    res.json({
      user: {
        id: user.id.toString(),
        firstName: user.firstName,
        lastName: user.lastName ?? null,
        username: user.username ?? null,
        photoUrl: user.photoUrl ?? null,
        isAdmin: user.isAdmin,
      },
      botUsername: bot.botInfo?.username ?? null,
      subscription: {
        isSubscribed: subscription.isSubscribed,
        missingChannels: subscription.missingChannels.map((c) => ({
          id: c.id,
          title: c.title,
          inviteLink: c.inviteLink,
        })),
      },
    });
  });

  router.get('/subscription', async (req: Request, res: Response) => {
    const user = req.tgUser!;
    if (user.isAdmin) {
      res.json({ isSubscribed: true, missingChannels: [] });
      return;
    }
    const subscription = await checkUserSubscription(bot.api, user.id);
    res.json({
      isSubscribed: subscription.isSubscribed,
      missingChannels: subscription.missingChannels.map((c) => ({
        id: c.id,
        title: c.title,
        inviteLink: c.inviteLink,
      })),
    });
  });

  const requireSubscription = async (
    req: Request,
    res: Response,
    next: (error?: unknown) => void
  ) => {
    if (req.tgUser!.isAdmin) {
      next();
      return;
    }

    try {
      const subscription = await checkUserSubscription(bot.api, req.tgUser!.id);
      if (!subscription.isSubscribed) {
        res.status(403).json({
          error: TEXTS.miniApp.subscriptionBlocked,
          requiresSubscription: true,
          missingChannels: subscription.missingChannels.map((c) => ({
            id: c.id,
            title: c.title,
            inviteLink: c.inviteLink,
          })),
        });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  // Keep catalog and personal library data behind the required-channel subscription gate.
  router.use(requireSubscription);

  // Home feed (featured banner, newest, top, genre rows, filter metadata)
  router.get('/movies/home', async (_req: Request, res: Response) => {
    const feed = await getHomeFeed();
    res.json(feed);
  });

  // Search & filter movies
  router.get('/movies', async (req: Request, res: Response) => {
    const parsed = moviesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Noto‘g‘ri qidiruv parametrlari', issues: parsed.error.issues });
      return;
    }

    const { items, meta } = await queryPublishedMovies(parsed.data);
    res.json({
      items: items.map((m) => serializeMovie(m)),
      meta,
    });
  });

  router.get('/catalog/search', async (req: Request, res: Response) => {
    const parsed = z.object({ q: z.string().trim().min(1).max(120) }).safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Qidiruv so‘rovi noto‘g‘ri.' });
      return;
    }
    const items = await searchPublicCatalog(parsed.data.q);
    res.json({
      items: items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        posterUrl: item.posterFileId
          ? `/api/posters/${encodeURIComponent(item.posterFileId)}`
          : null,
      })),
    });
  });

  router.get('/library/progress', async (req: Request, res: Response) => {
    res.json(await getUserCatalogProgress(req.tgUser!.id));
  });

  router.get('/catalog/collections', async (req: Request, res: Response) => {
    const parsed = moviesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Noto‘g‘ri sahifalash parametrlari.' });
      return;
    }
    const { items, meta } = await listPublicCollections(
      parsed.data.page,
      parsed.data.pageSize
    );
    res.json({
      items: items.map((collection) => ({
        ...collection,
        coverUrl: collection.coverFileId
          ? `/api/posters/${encodeURIComponent(collection.coverFileId)}`
          : null,
      })),
      meta,
    });
  });

  router.get('/catalog/collections/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri to‘plam ID.' });
      return;
    }
    const collection = await getPublicCollection(id);
    if (!collection) {
      res.status(404).json({ error: 'To‘plam topilmadi.' });
      return;
    }
    const parsed = moviesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Noto‘g‘ri sahifalash parametrlari.' });
      return;
    }
    const { items, meta } = await listPublicCollectionEntries(
      id,
      parsed.data.page,
      parsed.data.pageSize
    );
    res.json({
      collection: {
        ...collection,
        coverUrl: collection.coverFileId
          ? `/api/posters/${encodeURIComponent(collection.coverFileId)}`
          : null,
      },
      items: items.map((item) => ({
        ...item,
        posterUrl: item.posterFileId
          ? `/api/posters/${encodeURIComponent(item.posterFileId)}`
          : null,
      })),
      meta,
    });
  });

  router.get('/catalog/series', async (req: Request, res: Response) => {
    const parsed = z.object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(40).default(16),
      collectionId: z.coerce.number().int().positive().optional(),
      sort: z.enum(['newest', 'top']).default('newest'),
    }).safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Noto‘g‘ri serial qidiruv parametrlari.' });
      return;
    }
    const { items, meta } = await listPublicSeries(
      parsed.data.page,
      parsed.data.pageSize,
      parsed.data.collectionId,
      parsed.data.sort
    );
    res.json({
      items: items.map((series) => ({
        ...series,
        posterUrl: series.posterFileId
          ? `/api/posters/${encodeURIComponent(series.posterFileId)}`
          : null,
      })),
      meta,
    });
  });

  router.get('/catalog/series/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri serial ID.' });
      return;
    }
    const series = await getPublicSeries(id);
    if (!series) {
      res.status(404).json({ error: 'Serial topilmadi.' });
      return;
    }
    res.json({
      series: {
        ...series,
        posterUrl: series.posterFileId
          ? `/api/posters/${encodeURIComponent(series.posterFileId)}`
          : null,
      },
    });
  });

  router.get('/catalog/seasons/:id/episodes', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri mavsum ID.' });
      return;
    }
    const season = await getPublicSeason(id);
    if (!season) {
      res.status(404).json({ error: 'Mavsum topilmadi.' });
      return;
    }
    const parsed = z.object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(40).default(16),
    }).safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Noto‘g‘ri sahifalash parametrlari.' });
      return;
    }
    const { items, meta } = await listPublicEpisodes(
      id,
      parsed.data.page,
      parsed.data.pageSize
    );
    res.json({
      season: { id: season.id, number: season.number, series: { id: season.series.id, title: season.series.title } },
      items: items.map(({ id: episodeId, number, title, duration }) => ({
        id: episodeId,
        number,
        title,
        duration,
      })),
      meta,
    });
  });

  router.post('/catalog/episodes/:id/watch', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri qism ID.' });
      return;
    }
    const episode = await getPublicEpisode(id);
    if (!episode) {
      res.status(404).json({ error: 'Qism topilmadi.' });
      return;
    }
    const { series } = episode.season;
    const caption = `📺 ${series.title} · ${episode.season.number}-mavsum · ${episode.number}-qism`;
    try {
      if (episode.fileType === 'video') {
        await bot.api.sendVideo(Number(req.tgUser!.id), episode.fileId, { caption });
      } else {
        await bot.api.sendDocument(Number(req.tgUser!.id), episode.fileId, { caption });
      }
    } catch (err) {
      logger.warn('Failed to deliver episode to user Telegram chat', {
        userId: req.tgUser!.id.toString(),
        episodeId: episode.id,
        error: err instanceof Error ? err.message : String(err),
      });
      res.status(502).json({ error: 'Qismni Telegram chatga yuborib bo‘lmadi.' });
      return;
    }
    await recordEpisodeWatch(episode.id, series.id, req.tgUser!.id);
    res.json({ ok: true, message: 'Qism Telegram chatingizga yuborildi.' });
  });

  // Movie detail
  router.get('/movies/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri kino ID' });
      return;
    }

    const movie = await getMovieById(id);
    if (!movie || (!movie.isPublished && !req.tgUser!.isAdmin)) {
      res.status(404).json({ error: TEXTS.miniApp.movieNotFound });
      return;
    }

    const [isFavorite, isWatched] = await Promise.all([
      isMovieFavorited(req.tgUser!.id, movie.id),
      isMovieWatched(req.tgUser!.id, movie.id),
    ]);
    res.json({ movie: serializeMovie(movie, { isFavorite, isWatched }) });
  });

  // Watch movie -> sends Telegram video via file_id + records watch history
  router.post('/movies/:id/watch', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri kino ID' });
      return;
    }

    const user = req.tgUser!;
    const movie = await getMovieById(id);
    if (!movie || (!movie.isPublished && !user.isAdmin)) {
      res.status(404).json({ error: TEXTS.miniApp.movieNotFound });
      return;
    }

    const caption = TEXTS.miniApp.watchSentBotNotice(movie.title, movie.code);
    const replyMarkup = bot.botInfo?.username
      ? buildMovieShareKeyboard(bot.botInfo.username, { code: movie.code, title: movie.title })
      : undefined;

    try {
      if (movie.fileType === 'video') {
        await bot.api.sendVideo(Number(user.id), movie.fileId, {
          caption,
          parse_mode: 'HTML',
          reply_markup: replyMarkup,
        });
      } else {
        await bot.api.sendDocument(Number(user.id), movie.fileId, {
          caption,
          parse_mode: 'HTML',
          reply_markup: replyMarkup,
        });
      }
    } catch (err) {
      logger.warn('Failed to deliver movie to user Telegram chat', {
        userId: user.id.toString(),
        movieId: movie.id,
        error: err instanceof Error ? err.message : String(err),
      });
      res.status(502).json({ error: TEXTS.miniApp.deliveryFailed });
      return;
    }

    const updated = await recordMovieWatch(movie.id, user.id);
    res.json({
      ok: true,
      views: updated.views,
      message: TEXTS.miniApp.sentToChat,
    });
  });

  // Favorites & Watch History
  router.post('/movies/:id/favorite', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri kino ID' });
      return;
    }

    const movie = await getMovieById(id);
    if (!movie || (!movie.isPublished && !req.tgUser!.isAdmin)) {
      res.status(404).json({ error: TEXTS.miniApp.movieNotFound });
      return;
    }

    const isFavorite = await toggleFavorite(req.tgUser!.id, movie.id);
    res.json({ isFavorite });
  });

  router.get('/favorites', async (req: Request, res: Response) => {
    const items = await getUserFavorites(req.tgUser!.id);
    res.json({ items });
  });

  router.get('/history', async (req: Request, res: Response) => {
    const items = await getUserWatchHistory(req.tgUser!.id);
    res.json({ items });
  });

  // ============================================================================
  // ADMIN ROUTES — STRICTLY ENFORCED ON SERVER AGAINST ADMIN_IDS (returns 403)
  // ============================================================================
  const adminRouter = Router();
  adminRouter.use(adminOnly);

  adminRouter.get('/collections', async (_req: Request, res: Response) => {
    const collections = await listAdminCollections();
    res.json({
      collections: collections.map((collection) => ({
        ...collection,
        coverUrl: collection.coverFileId
          ? `/api/posters/${encodeURIComponent(collection.coverFileId)}`
          : null,
      })),
    });
  });

  adminRouter.post('/collections', async (req: Request, res: Response) => {
    const parsed = collectionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'To‘plam nomi noto‘g‘ri.' });
      return;
    }
    if (await getCollectionByName(parsed.data.name)) {
      res.status(409).json({ error: 'Bunday nomli to‘plam allaqachon mavjud.' });
      return;
    }
    const collection = await createCollection(parsed.data.name, parsed.data.coverFileId);
    logger.info('Admin created collection', {
      userId: req.tgUser!.id.toString(),
      collectionId: collection.id,
    });
    res.status(201).json({ collection });
  });

  adminRouter.get('/collections/:id/items', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri to‘plam ID.' });
      return;
    }
    const contents = await getAdminCollectionContents(id);
    if (!contents) {
      res.status(404).json({ error: 'To‘plam topilmadi.' });
      return;
    }
    res.json(contents);
  });

  adminRouter.patch('/collections/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    const parsed = collectionSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ error: 'To‘plam ma‘lumotlari noto‘g‘ri.' });
      return;
    }
    const contents = await getAdminCollectionContents(id);
    if (!contents) {
      res.status(404).json({ error: 'To‘plam topilmadi.' });
      return;
    }
    const duplicate = await getCollectionByName(parsed.data.name);
    if (duplicate && duplicate.id !== id) {
      res.status(409).json({ error: 'Bunday nomli to‘plam allaqachon mavjud.' });
      return;
    }
    const collection = await renameCollection(
      id,
      parsed.data.name,
      parsed.data.coverFileId
    );
    res.json({ collection });
  });

  adminRouter.post('/collections/:id/items', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    const parsed = collectionItemSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ error: 'Kontent ma‘lumotlari noto‘g‘ri.' });
      return;
    }
    const collection = await getAdminCollectionContents(id);
    if (!collection) {
      res.status(404).json({ error: 'To‘plam topilmadi.' });
      return;
    }

    if (parsed.data.kind === 'movie') {
      const movie = await getMovieByCode(parsed.data.code);
      if (!movie) {
        res.status(404).json({ error: 'Kino kodi topilmadi.' });
        return;
      }
      if (collection.movies.some((item) => item.id === movie.id)) {
        res.status(409).json({ error: 'Kino bu to‘plamga allaqachon qo‘shilgan.' });
        return;
      }
      await addMovieToCollection(id, movie.id);
      res.json({ ok: true });
      return;
    }

    const series = await getSeriesByCode(parsed.data.code);
    if (!series) {
      res.status(404).json({ error: 'Serial kodi topilmadi.' });
      return;
    }
    if (collection.series.some((item) => item.id === series.id)) {
      res.status(409).json({ error: 'Serial bu to‘plamga allaqachon qo‘shilgan.' });
      return;
    }
    await addSeriesToCollection(id, series.id);
    res.json({ ok: true });
  });

  adminRouter.delete('/collections/:id/items/:kind/:code', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    const code = parseIdParam(req.params.code);
    const kind = req.params.kind;
    if (!id || !code || (kind !== 'movie' && kind !== 'series')) {
      res.status(400).json({ error: 'Kontent manzili noto‘g‘ri.' });
      return;
    }
    const collection = await getAdminCollectionContents(id);
    if (!collection) {
      res.status(404).json({ error: 'To‘plam topilmadi.' });
      return;
    }

    if (kind === 'movie') {
      const movie = await getMovieByCode(code);
      if (!movie || !collection.movies.some((item) => item.id === movie.id)) {
        res.status(404).json({ error: 'Kino bu to‘plamda topilmadi.' });
        return;
      }
      await removeMovieFromCollection(id, movie.id);
    } else {
      const series = await getSeriesByCode(code);
      if (!series || !collection.series.some((item) => item.id === series.id)) {
        res.status(404).json({ error: 'Serial bu to‘plamda topilmadi.' });
        return;
      }
      await removeSeriesFromCollection(id, series.id);
    }
    res.json({ ok: true });
  });

  adminRouter.delete('/collections/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri to‘plam ID.' });
      return;
    }
    const contents = await getAdminCollectionContents(id);
    if (!contents) {
      res.status(404).json({ error: 'To‘plam topilmadi.' });
      return;
    }
    await deleteCollection(id);
    logger.info('Admin deleted collection without deleting its movies or series', {
      userId: req.tgUser!.id.toString(),
      collectionId: id,
    });
    res.json({ ok: true });
  });

  adminRouter.get('/series', async (req: Request, res: Response) => {
    const series = await listAdminSeries();
    logger.info('Admin series list loaded', {
      userId: req.tgUser!.id.toString(),
      count: series.length,
    });
    res.json({ items: series });
  });

  adminRouter.post('/series', async (req: Request, res: Response) => {
    const parsed = createSeriesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Serial ma’lumotlari noto‘g‘ri.' });
      return;
    }
    const series = await createSeries(parsed.data);
    logger.info('Admin created series', {
      userId: req.tgUser!.id.toString(),
      seriesId: series.id,
      code: series.code,
    });
    res.status(201).json({ series });
  });

  adminRouter.get('/series/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri serial ID.' });
      return;
    }
    const series = await getAdminSeriesById(id);
    if (!series) {
      res.status(404).json({ error: 'Serial topilmadi.' });
      return;
    }
    res.json({
      series: {
        id: series.id,
        code: series.code,
        title: series.title,
        description: series.description,
        aliases: series.aliases,
        posterFileId: series.posterFileId,
        isPublished: series.isPublished,
        seasons: series.seasons.map((season) => ({
          id: season.id,
          number: season.number,
          episodes: season.episodes.map((episode) => ({
            id: episode.id,
            number: episode.number,
            title: episode.title,
            duration: episode.duration,
          })),
        })),
      },
    });
  });

  adminRouter.patch('/series/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    const parsed = updateSeriesSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ error: 'Serial ma’lumotlari noto‘g‘ri.' });
      return;
    }
    if (!(await getAdminSeriesById(id))) {
      res.status(404).json({ error: 'Serial topilmadi.' });
      return;
    }
    const series = await updateSeriesById(id, parsed.data);
    logger.info('Admin updated series', {
      userId: req.tgUser!.id.toString(),
      seriesId: id,
    });
    res.json({
      series: {
        id: series.id,
        code: series.code,
        title: series.title,
        description: series.description,
        aliases: series.aliases,
        posterFileId: series.posterFileId,
        isPublished: series.isPublished,
      },
    });
  });

  adminRouter.post('/series/:id/seasons', async (req: Request, res: Response) => {
    const seriesId = parseIdParam(req.params.id);
    const parsed = seasonSchema.safeParse(req.body);
    if (!seriesId || !parsed.success) {
      res.status(400).json({ error: 'Mavsum ma’lumotlari noto‘g‘ri.' });
      return;
    }
    const series = await getAdminSeriesById(seriesId);
    if (!series) {
      res.status(404).json({ error: 'Serial topilmadi.' });
      return;
    }
    if (await getAdminSeason(seriesId, parsed.data.number)) {
      res.status(409).json({ error: 'Bu mavsum allaqachon mavjud.' });
      return;
    }
    const season = await createSeason(seriesId, parsed.data.number);
    logger.info('Admin created series season', {
      userId: req.tgUser!.id.toString(),
      seriesId,
      seasonId: season.id,
      number: season.number,
    });
    res.status(201).json({ season });
  });

  adminRouter.patch('/seasons/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    const parsed = seasonSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ error: 'Mavsum ma’lumotlari noto‘g‘ri.' });
      return;
    }
    const existing = await getAdminSeasonById(id);
    if (!existing) {
      res.status(404).json({ error: 'Mavsum topilmadi.' });
      return;
    }
    const duplicate = await getAdminSeason(existing.seriesId, parsed.data.number);
    if (duplicate && duplicate.id !== id) {
      res.status(409).json({ error: 'Bu mavsum raqami allaqachon ishlatilgan.' });
      return;
    }
    const season = await updateSeasonById(id, parsed.data.number);
    res.json({ season });
  });

  adminRouter.post('/seasons/:id/episodes', async (req: Request, res: Response) => {
    const seasonId = parseIdParam(req.params.id);
    const parsed = episodeSchema.safeParse(req.body);
    if (!seasonId || !parsed.success) {
      res.status(400).json({ error: 'Qism ma’lumotlari noto‘g‘ri.' });
      return;
    }
    const season = await getAdminSeasonById(seasonId);
    if (!season) {
      res.status(404).json({ error: 'Mavsum topilmadi.' });
      return;
    }
    if (await getAdminEpisode(seasonId, parsed.data.number)) {
      res.status(409).json({ error: 'Bu qism allaqachon mavjud.' });
      return;
    }
    const sourceMovie = await getMovieById(parsed.data.sourceMovieId);
    if (!sourceMovie || sourceMovie.isPublished) {
      res.status(400).json({
        error: 'Qism videosi uchun botga yuborilgan nashr qilinmagan videoni tanlang.',
      });
      return;
    }
    const episode = await createEpisode({
      seasonId,
      number: parsed.data.number,
      title: parsed.data.title,
      fileId: sourceMovie.fileId,
      fileType: sourceMovie.fileType === 'document' ? 'document' : 'video',
      storageMessageId: sourceMovie.storageMessageId,
      duration: sourceMovie.duration,
    });
    logger.info('Admin created series episode from uploaded draft video', {
      userId: req.tgUser!.id.toString(),
      seriesId: season.seriesId,
      seasonId,
      episodeId: episode.id,
      number: episode.number,
    });
    res.status(201).json({
      episode: {
        id: episode.id,
        seasonId: episode.seasonId,
        number: episode.number,
        title: episode.title,
      },
    });
  });

  adminRouter.patch('/episodes/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    const parsed = episodeUpdateSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ error: 'Qism ma’lumotlari noto‘g‘ri.' });
      return;
    }
    const existing = await getAdminEpisodeById(id);
    if (!existing) {
      res.status(404).json({ error: 'Qism topilmadi.' });
      return;
    }
    const duplicate = await getAdminEpisode(existing.seasonId, parsed.data.number);
    if (duplicate && duplicate.id !== id) {
      res.status(409).json({ error: 'Bu qism raqami allaqachon ishlatilgan.' });
      return;
    }
    const episode = await updateEpisodeById(id, parsed.data);
    res.json({
      episode: { id: episode.id, seasonId: episode.seasonId, number: episode.number, title: episode.title },
    });
  });

  adminRouter.delete('/series/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri serial ID.' });
      return;
    }
    const series = await getAdminSeriesById(id);
    if (!series) {
      res.status(404).json({ error: 'Serial topilmadi.' });
      return;
    }
    await deleteSeries(id);
    logger.info('Admin deleted series and its seasons and episodes', {
      userId: req.tgUser!.id.toString(),
      seriesId: id,
    });
    res.json({ ok: true });
  });

  adminRouter.delete('/seasons/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri mavsum ID.' });
      return;
    }
    const season = await getAdminSeasonById(id);
    if (!season) {
      res.status(404).json({ error: 'Mavsum topilmadi.' });
      return;
    }
    await deleteSeason(id);
    logger.info('Admin deleted season and its episodes', {
      userId: req.tgUser!.id.toString(),
      seriesId: season.seriesId,
      seasonId: id,
    });
    res.json({ ok: true });
  });

  adminRouter.delete('/episodes/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri qism ID.' });
      return;
    }
    const episode = await getAdminEpisodeById(id);
    if (!episode) {
      res.status(404).json({ error: 'Qism topilmadi.' });
      return;
    }
    await deleteEpisode(id);
    logger.info('Admin deleted series episode', {
      userId: req.tgUser!.id.toString(),
      seriesId: episode.season.seriesId,
      seasonId: episode.seasonId,
      episodeId: id,
    });
    res.json({ ok: true });
  });

  adminRouter.get('/movies', async (req: Request, res: Response) => {
    const statusRaw = typeof req.query.status === 'string' ? req.query.status : 'all';
    const status =
      statusRaw === 'draft' || statusRaw === 'published' ? statusRaw : 'all';
    const items = await listAdminMovies(status);
    logger.info('Admin movie drafts loaded', {
      userId: req.tgUser!.id.toString(),
      status,
      count: items.length,
    });
    res.json({ items });
  });

  adminRouter.post('/posters', uploadMemory.single('poster'), async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'Poster rasmi yuborilmadi.' });
      return;
    }

    const fileId = await uploadPosterToTelegram(
      bot.api,
      req.tgUser!.id,
      req.file.buffer,
      req.file.originalname || 'poster.jpg'
    );

    res.json({
      posterFileId: fileId,
      posterUrl: `/api/posters/${encodeURIComponent(fileId)}`,
    });
  });

  adminRouter.post(
    '/movies/upload',
    uploadVideoMemory.single('video'),
    async (req: Request, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Video fayl tanlanmadi.' });
        return;
      }

      let sent: Awaited<ReturnType<typeof bot.api.sendVideo>>;
      try {
        sent = await bot.api.sendVideo(
          Number(req.tgUser!.id),
          new InputFile(req.file.buffer, req.file.originalname || 'kino.mp4'),
          { disable_notification: true }
        );
      } catch (error) {
        logger.error('Mini App direct video upload to Telegram failed', error, {
          userId: req.tgUser!.id.toString(),
          size: req.file.size,
        });
        res.status(502).json({ error: 'Videoni Telegramga yuklab bo‘lmadi.' });
        return;
      }

      const video = sent.video;
      if (!video) {
        await bot.api.deleteMessage(Number(req.tgUser!.id), sent.message_id).catch(() => undefined);
        res.status(502).json({ error: 'Telegram video file_id qaytarmadi.' });
        return;
      }

      await bot.api.deleteMessage(Number(req.tgUser!.id), sent.message_id).catch((error: unknown) => {
        logger.warn('Could not remove temporary direct video upload message', {
          userId: req.tgUser!.id.toString(),
          messageId: sent.message_id,
          error: error instanceof Error ? error.message : String(error),
        });
      });

      try {
        const draft = await createDraftMovieFromBot({
          fileId: video.file_id,
          fileType: 'video',
          title: req.file.originalname.replace(/\.[^.]+$/, '').slice(0, 120) || 'Yangi kino',
          durationSec: video.duration,
          fileSize: video.file_size ?? req.file.size,
        });
        logger.info('Admin direct Mini App upload saved as draft', {
          userId: req.tgUser!.id.toString(),
          movieId: draft.id,
          code: draft.code,
          fileSize: draft.fileSize?.toString() ?? null,
        });
        res.status(201).json({ movie: serializeMovie(draft) });
      } catch (error) {
        logger.error('Failed to persist direct Mini App video upload', error, {
          userId: req.tgUser!.id.toString(),
          messageId: sent.message_id,
        });
        res.status(500).json({ error: 'Video Telegramga yuklandi, ammo qoralama bazaga saqlanmadi.' });
      }
    }
  );

  adminRouter.patch('/movies/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri kino ID' });
      return;
    }

    const existing = await getMovieById(id);
    if (!existing) {
      res.status(404).json({ error: TEXTS.miniApp.movieNotFound });
      return;
    }

    const parsed = updateMovieSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Ma‘lumotlar noto‘g‘ri to‘ldirilgan', issues: parsed.error.issues });
      return;
    }

    const data = parsed.data;
    if (data.code && data.code !== existing.code) {
      const [movieCodeTaken, seriesCodeTaken] = await Promise.all([
        getMovieByCode(data.code),
        getSeriesByCode(data.code),
      ]);
      if (movieCodeTaken || seriesCodeTaken) {
        res.status(409).json({ error: `${data.code} kodi allaqachon band.` });
        return;
      }
    }
    if (data.collectionId !== undefined && data.collectionId !== null) {
      const collection = await getAdminCollectionContents(data.collectionId);
      if (!collection) {
        res.status(404).json({ error: 'Tanlangan to‘plam topilmadi.' });
        return;
      }
    }
    if (data.collectionIds !== undefined) {
      const collections = await listAdminCollections();
      if (data.collectionIds.some((collectionId) =>
        !collections.some((collection) => collection.id === collectionId)
      )) {
        res.status(404).json({ error: 'Tanlangan to‘plamlardan biri topilmadi.' });
        return;
      }
    }

    const updated = await updateMovieById(id, {
      ...data,
      videoUrl: data.videoUrl === '' ? null : data.videoUrl,
    });
    res.json({ movie: serializeMovie(updated) });
  });

  adminRouter.delete('/movies/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri kino ID' });
      return;
    }

    const existing = await getMovieById(id);
    if (!existing) {
      res.status(404).json({ error: TEXTS.miniApp.movieNotFound });
      return;
    }

    await deleteMovieById(id);
    res.json({ ok: true });
  });

  adminRouter.get('/stats', async (_req: Request, res: Response) => {
    const [userStats, movieStats, dailyActivity] = await Promise.all([
      getUserStats(),
      getMovieStats(),
      getDailyActivityStats(7),
    ]);

    res.json({
      userStats,
      movieStats,
      dailyActivity,
    });
  });

  adminRouter.post(
    '/broadcast',
    uploadMemory.single('image'),
    async (req: Request, res: Response) => {
      const parsed = broadcastSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Xabar matni noto‘g‘ri.' });
        return;
      }

      if (!parsed.data.text && !req.file) {
        res.status(400).json({ error: 'Xabar matni yoki rasm kiriting.' });
        return;
      }

      const report = await runMiniAppBroadcast({
        api: bot.api,
        text: parsed.data.text,
        imageBuffer: req.file?.buffer,
        imageFilename: req.file?.originalname,
        batchSize: config.broadcastBatchSize,
        delayMs: config.broadcastDelayMs,
      });

      res.json({ report });
    }
  );

  adminRouter.get('/users', async (_req: Request, res: Response) => {
    const users = await listRecentUsers(80);
    res.json({ users });
  });

  adminRouter.post('/users/:userId/ban', async (req: Request, res: Response) => {
    const userId = req.params.userId;
    if (typeof userId !== 'string' || !/^\d+$/.test(userId)) {
      res.status(400).json({ error: 'Noto‘g‘ri foydalanuvchi ID' });
      return;
    }

    const targetId = BigInt(userId);
    if (isEnvAdmin(targetId, config.adminIds)) {
      res.status(400).json({ error: 'Adminni ban qilib bo‘lmaydi!' });
      return;
    }

    const parsed = banUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Noto‘g‘ri sabab matni' });
      return;
    }

    await banUser(targetId, parsed.data.reason ?? null, req.tgUser!.id);
    res.json({ ok: true });
  });

  adminRouter.delete('/users/:userId/ban', async (req: Request, res: Response) => {
    const userId = req.params.userId;
    if (typeof userId !== 'string' || !/^\d+$/.test(userId)) {
      res.status(400).json({ error: 'Noto‘g‘ri foydalanuvchi ID' });
      return;
    }

    const targetId = BigInt(userId);
    await unbanUser(targetId);
    res.json({ ok: true });
  });

  adminRouter.get('/channels', async (_req: Request, res: Response) => {
    const channels = await listChannels();
    res.json({ channels });
  });

  adminRouter.post('/channels', async (req: Request, res: Response) => {
    const parsed = addChannelSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Kanal ma‘lumotlari noto‘g‘ri.' });
      return;
    }

    const identifier = normalizeChannelIdentifier(parsed.data.identifier);
    if (!identifier) {
      res.status(400).json({ error: 'Kanal @username yoki -100... ID formatida bo‘lishi kerak.' });
      return;
    }

    const verified = await verifyBotIsChannelAdmin(bot.api, identifier);
    if (!verified.ok) {
      res.status(400).json({
        error: 'Bot bu kanalda admin emas yoki kanal topilmadi.',
      });
      return;
    }

    const existing = await getChannelByChatId(verified.chatId);
    if (existing) {
      res.status(409).json({ error: 'Bu kanal allaqachon qo‘shilgan.' });
      return;
    }

    const inviteLink = parsed.data.inviteLink || verified.inviteLink;
    if (!inviteLink) {
      res.status(400).json({ error: 'Shaxsiy kanal uchun taklif havolasini (inviteLink) kiriting.' });
      return;
    }

    const channel = await addChannel({
      chatId: verified.chatId,
      title: verified.title,
      inviteLink,
    });

    res.status(201).json({ channel });
  });

  adminRouter.delete('/channels/:id', async (req: Request, res: Response) => {
    const id = parseIdParam(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Noto‘g‘ri kanal ID' });
      return;
    }

    await removeChannel(id);
    res.json({ ok: true });
  });

  router.use('/admin', adminRouter);

  return router;
}
