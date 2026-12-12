import http from 'http';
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
import { TEXTS } from './texts';
import type { BaseContext, BotContext, SessionData } from './types';

function createHealthServer(port: number): http.Server {
  const server = http.createServer((req, res) => {
    if (req.url === '/health' || req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', service: 'kinozal-bot' }));
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });
  server.listen(port, '0.0.0.0', () => {
    logger.info('Healthcheck HTTP server listening', { port });
  });
  return server;
}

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

  let runnerHandle: RunnerHandle | null = null;
  let httpServer: http.Server | null = null;

  if (config.useWebhook && config.webhookUrl && config.port) {
    await bot.init();
    const webhookPath = '/webhook';
    const fullWebhookUrl = `${config.webhookUrl.replace(/\/+$/, '')}${webhookPath}`;
    const handleUpdate = webhookCallback(bot, 'http', {
      secretToken: config.webhookSecret,
    });

    httpServer = http.createServer(async (req, res) => {
      if (req.method === 'POST' && req.url === webhookPath) {
        await handleUpdate(req, res);
        return;
      }
      if (req.method === 'GET' && (req.url === '/health' || req.url === '/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', mode: 'webhook' }));
        return;
      }
      res.writeHead(404);
      res.end('Not Found');
    });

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
    // Long polling mode (default Railway worker)
    await bot.api.deleteWebhook({ drop_pending_updates: false });
    await bot.init();

    if (config.port) {
      httpServer = createHealthServer(config.port);
    }

    runnerHandle = run(bot);
    logger.info('KinoZal bot started in LONG POLLING mode', {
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
