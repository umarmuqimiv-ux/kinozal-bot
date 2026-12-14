import http from 'http';
import 'express-async-errors';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { Bot, GrammyError, HttpError, session, webhookCallback } from 'grammy';
import { conversations, createConversation, type VersionedState, type ConversationData } from '@grammyjs/conversations';
import { run, sequentialize, type RunnerHandle } from '@grammyjs/runner';
import { apiThrottler } from '@grammyjs/transformer-throttler';

import { loadConfig } from './config';
import { connectDatabase, disconnectDatabase } from './db/prisma';
import { PrismaStorageAdapter } from './db/sessionStorage';
import { logger } from './services/logger';
import { createRateLimitMiddleware } from './middlewares/rateLimit';
import { banCheckMiddleware } from './middlewares/banCheck';
import { subscriptionMiddleware } from './middlewares/subscription';
import { adminHandlers } from './handlers/adminHandlers';
import { userHandlers } from './handlers/userHandlers';
import {
  addAdminConversation,
  addChannelConversation,
  addMovieConversation,
  banUserConversation,
  broadcastConversation,
  deleteMovieConversation,
  editMovieConversation,
  removeAdminConversation,
  unbanUserConversation,
} from './handlers/adminConversations';
import {
  addEpisodeConversation,
  addSeasonConversation,
  addSeriesConversation,
  collectionManagementConversation,
  deleteCatalogConversation,
} from './handlers/catalogConversations';
import { createApiRouter } from './api/routes';
import { TEXTS } from './texts';
import type { BaseContext, BotContext, SessionData } from './types';

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  await connectDatabase();

  const bot = new Bot<BotContext>(config.botToken);

  // Respect Telegram API rate limits globally
  bot.api.config.use(apiThrottler());

  // Attach config to every context
  bot.use(async (ctx, next) => {
    ctx.config = config;
    await next();
  });

  // Prevent race conditions for concurrent updates from the same user/chat
  bot.use(
    sequentialize((ctx) => {
      const chatId = ctx.chat?.id ?? ctx.from?.id;
      return chatId !== undefined ? chatId.toString() : undefined;
    })
  );

  // Persistent PostgreSQL session storage
  bot.use(
    session({
      initial: (): SessionData => ({}),
      storage: new PrismaStorageAdapter<SessionData>('sess:'),
    })
  );

  // Spam protection (1 req/sec per user) & Ban check
  bot.use(createRateLimitMiddleware(config.rateLimitMs));
  bot.use(banCheckMiddleware);

  // Persistent PostgreSQL conversation (FSM) storage
  bot.use(
    conversations<BotContext, BaseContext>({
      storage: {
        type: 'key',
        version: 1,
        prefix: 'conv:',
        adapter: new PrismaStorageAdapter<VersionedState<ConversationData>>('conv:'),
      },
      plugins: [
        async (ctx, next) => {
          ctx.config = config;
          await next();
        },
      ],
    })
  );

  // Register admin conversations
  bot.use(createConversation(addMovieConversation, 'addMovieConversation'));
  bot.use(createConversation(editMovieConversation, 'editMovieConversation'));
  bot.use(createConversation(deleteMovieConversation, 'deleteMovieConversation'));
  bot.use(createConversation(addChannelConversation, 'addChannelConversation'));
  bot.use(createConversation(broadcastConversation, 'broadcastConversation'));
  bot.use(createConversation(addAdminConversation, 'addAdminConversation'));
  bot.use(createConversation(removeAdminConversation, 'removeAdminConversation'));
  bot.use(createConversation(banUserConversation, 'banUserConversation'));
  bot.use(createConversation(unbanUserConversation, 'unbanUserConversation'));
  bot.use(createConversation(addSeriesConversation, 'addSeriesConversation'));
  bot.use(createConversation(addSeasonConversation, 'addSeasonConversation'));
  bot.use(createConversation(addEpisodeConversation, 'addEpisodeConversation'));
  bot.use(createConversation(collectionManagementConversation, 'collectionManagementConversation'));
  bot.use(createConversation(deleteCatalogConversation, 'deleteCatalogConversation'));

  // Admin handlers (before user subscription gate)
  bot.use(adminHandlers);

  // Mandatory channel subscription gate + user handlers
  bot.use(subscriptionMiddleware);
  bot.use(userHandlers);

  // Global error handler — keeps the bot running after unexpected errors
  bot.catch(async (err) => {
    const ctx = err.ctx;
    const error = err.error;

    if (error instanceof GrammyError) {
      logger.error('Telegram API error (GrammyError)', error, {
        updateId: ctx.update.update_id,
        userId: ctx.from?.id,
        chatId: ctx.chat?.id,
        method: error.method,
        errorCode: error.error_code,
      });
    } else if (error instanceof HttpError) {
      logger.error('Telegram network error (HttpError)', error, {
        updateId: ctx.update.update_id,
        userId: ctx.from?.id,
      });
    } else {
      logger.error('Unhandled error in bot middleware', error, {
        updateId: ctx.update.update_id,
        userId: ctx.from?.id,
        chatId: ctx.chat?.id,
      });
    }

    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({ text: TEXTS.unexpectedError }).catch(() => undefined);
    } else if (ctx.chat) {
      await ctx.reply(TEXTS.unexpectedError).catch(() => undefined);
    }
  });

  // Configure bot commands menu
  await bot.api
    .setMyCommands([
      { command: 'start', description: 'Botni ishga tushirish' },
      { command: 'search', description: "Kino nomi bo'yicha qidirish" },
      { command: 'help', description: "Qo'llanma" },
      { command: 'admin', description: 'Admin panel' },
    ])
    .catch((err) => {
      logger.warn('Failed to set bot commands', {
        error: err instanceof Error ? err.message : String(err),
      });
    });

  if (config.webappUrl) {
    await bot.api
      .setChatMenuButton({
        menu_button: {
          type: 'web_app',
          text: TEXTS.buttons.openMiniApp,
          web_app: { url: config.webappUrl },
        },
      })
      .catch((err) => {
        logger.warn('Failed to configure Telegram menu button', {
          error: err instanceof Error ? err.message : String(err),
        });
      });
  }

  let runnerHandle: RunnerHandle | null = null;
  let httpServer: http.Server | null = null;

  // Build Express application — serves both the API and the built Mini App frontend
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false, // Telegram Mini App needs inline scripts
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors({
      origin: config.webappUrl || false,
      credentials: false,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));

  // REST API routes for the Mini App
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Juda ko‘p so‘rov yuborildi. Birozdan so‘ng qayta urinib ko‘ring.' },
    })
  );
  app.use('/api', createApiRouter(bot, config));
  app.use(
    '/api',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }

      const errorStatus =
        typeof err === 'object' && err !== null
          ? 'status' in err && typeof err.status === 'number'
            ? err.status
            : 'statusCode' in err && typeof err.statusCode === 'number'
              ? err.statusCode
              : 'code' in err && err.code === 'LIMIT_FILE_SIZE'
                ? 413
                : 500
          : 500;
      const status = errorStatus >= 400 && errorStatus < 600 ? errorStatus : 500;
      logger.error('Unhandled API error', err, { status });
      res.status(status).json({
        error: status < 500 && err instanceof Error ? err.message : TEXTS.unexpectedError,
      });
    }
  );

  // The frontend is built separately into web/dist and served from this same Railway service.
  const frontendDist = path.resolve(process.cwd(), 'web', 'dist');
  app.use(express.static(frontendDist));

  // SPA fallback — all non-API routes return index.html
  app.get('*', (_req, res) => {
    const indexPath = path.join(frontendDist, 'index.html');
    res.sendFile(indexPath, (err) => {
      if (err) {
        res.status(503).json({ error: 'Mini App build fayllari topilmadi.' });
      }
    });
  });

  if (config.useWebhook && config.webappUrl && config.port) {
    await bot.init();
    const webhookPath = '/webhook';
    const fullWebhookUrl = `${config.webappUrl.replace(/\/+$/, '')}${webhookPath}`;
    const handleUpdate = webhookCallback(bot, 'http', {
      secretToken: config.webhookSecret,
    });

    // Mount webhook handler before the SPA fallback
    app.post(webhookPath, async (req, res) => {
      await handleUpdate(req as any, res as any);
    });

    httpServer = http.createServer(app);
    await new Promise<void>((resolve) => {
      httpServer!.listen(config.port, '0.0.0.0', () => resolve());
    });

    await bot.api.setWebhook(fullWebhookUrl, {
      secret_token: config.webhookSecret,
      drop_pending_updates: false,
    });

    logger.info('KinoZal bot started in WEBHOOK mode', {
      port: config.port,
      webhookUrl: fullWebhookUrl,
      botUsername: bot.botInfo.username,
    });
  } else {
    // Long polling mode (dev or when WEBAPP_URL is not set)
    await bot.api.deleteWebhook({ drop_pending_updates: false });
    await bot.init();

    httpServer = http.createServer(app);
    await new Promise<void>((resolve) => {
      httpServer!.listen(config.port, '0.0.0.0', () => resolve());
    });

    runnerHandle = run(bot);
    logger.info('KinoZal bot started in LONG POLLING mode', {
      port: config.port,
      botUsername: bot.botInfo.username,
    });
  }

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}, shutting down gracefully...`);

    try {
      if (runnerHandle && runnerHandle.isRunning()) {
        await runnerHandle.stop();
        logger.info('Stopped grammY runner');
      }
      if (httpServer) {
        await new Promise<void>((resolve) => httpServer!.close(() => resolve()));
        logger.info('Closed HTTP server');
      }
      await disconnectDatabase();
      logger.info('Graceful shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error('Error during graceful shutdown', err);
      process.exit(1);
    }
  };

  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('SIGINT', () => void shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Promise Rejection', reason);
  });
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception', error);
  });
}

bootstrap().catch((err) => {
  logger.error('Fatal error during startup', err);
  process.exit(1);
});
