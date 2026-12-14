import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { Bot } from 'grammy';
import type { AppConfig } from '../config';
import type { BotContext } from '../types';
import { createAdminOnlyApiMiddleware, createTelegramAuthMiddleware } from './middleware';
import {
  deleteMovieById,
  getDailyActivityStats,
  getHomeFeed,
  getMovieByCode,
  getMovieById,
  getMovieStats,
  getUserFavorites,
  getUserWatchHistory,
  isMovieFavorited,
  listAdminMovies,
  queryPublishedMovies,
  recordWatchAndIncrement,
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

    const isFavorite = await isMovieFavorited(req.tgUser!.id, movie.id);
    res.json({ movie: serializeMovie(movie, { isFavorite }) });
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

    const updated = await recordWatchAndIncrement(movie.id, user.id);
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

  adminRouter.get('/movies', async (req: Request, res: Response) => {
    const statusRaw = typeof req.query.status === 'string' ? req.query.status : 'all';
    const status =
      statusRaw === 'draft' || statusRaw === 'published' ? statusRaw : 'all';
    const items = await listAdminMovies(status);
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
      const codeTaken = await getMovieByCode(data.code);
      if (codeTaken) {
        res.status(409).json({ error: `${data.code} kodi allaqachon band.` });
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
