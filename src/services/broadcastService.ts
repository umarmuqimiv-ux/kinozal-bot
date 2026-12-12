import { GrammyError, type Api } from 'grammy';
import { logger } from './logger';
import { getAllUserIds } from './userService';
import { TEXTS } from '../texts';

export interface BroadcastSource {
  fromChatId: number;
  messageId: number;
  isForwarded: boolean;
}

export interface BroadcastReport {
  total: number;
  sent: number;
  blocked: number;
  failed: number;
  durationSec: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isBlockedError(err: unknown): boolean {
  if (err instanceof GrammyError) {
    if (err.error_code === 403) return true;
    if (
      err.error_code === 400 &&
      /chat not found|user is deactivated|bot was blocked/i.test(err.description)
    ) {
      return true;
    }
  }
  return false;
}

async function sendSingleBroadcast(
  api: Api,
  targetUserId: bigint,
  source: BroadcastSource
): Promise<'sent' | 'blocked' | 'failed'> {
  const chatId = Number(targetUserId);

  const attemptSend = async () => {
    if (source.isForwarded) {
      await api.forwardMessage(chatId, source.fromChatId, source.messageId);
    } else {
      await api.copyMessage(chatId, source.fromChatId, source.messageId);
    }
  };

  try {
    await attemptSend();
    return 'sent';
  } catch (err) {
    if (err instanceof GrammyError && err.error_code === 429) {
      const retryAfter = err.parameters?.retry_after ?? 3;
      logger.warn('Broadcast hit Telegram 429 rate limit, waiting', {
        retryAfter,
        targetUserId: targetUserId.toString(),
      });
      await sleep((retryAfter + 0.5) * 1000);
      try {
        await attemptSend();
        return 'sent';
      } catch (retryErr) {
        if (isBlockedError(retryErr)) return 'blocked';
        logger.error('Broadcast retry failed', retryErr, {
          targetUserId: targetUserId.toString(),
        });
        return 'failed';
      }
    }

    if (isBlockedError(err)) {
      return 'blocked';
    }

    logger.error('Broadcast send error', err, {
      targetUserId: targetUserId.toString(),
    });
    return 'failed';
  }
}

export async function runBroadcast(params: {
  api: Api;
  adminChatId: number;
  statusMessageId: number;
  source: BroadcastSource;
  batchSize?: number;
  delayMs?: number;
}): Promise<BroadcastReport> {
  const {
    api,
    adminChatId,
    statusMessageId,
    source,
    batchSize = 25,
    delayMs = 1050,
  } = params;

  const startedAt = Date.now();
  const userIds = await getAllUserIds();
  const total = userIds.length;

  let sent = 0;
  let blocked = 0;
  let failed = 0;
  let processed = 0;
  let lastProgressUpdate = Date.now();

  for (let i = 0; i < userIds.length; i += batchSize) {
    const batch = userIds.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map((uid) => sendSingleBroadcast(api, uid, source))
    );

    for (const res of results) {
      processed += 1;
      if (res === 'sent') sent += 1;
      else if (res === 'blocked') blocked += 1;
      else failed += 1;
    }

    const now = Date.now();
    if (processed < total && now - lastProgressUpdate >= 2000) {
      lastProgressUpdate = now;
      await api
        .editMessageText(
          adminChatId,
          statusMessageId,
          TEXTS.admin.broadcast.progress(processed, total, sent, blocked + failed),
          { parse_mode: 'HTML' }
        )
        .catch(() => undefined);
    }

    if (i + batchSize < userIds.length) {
      await sleep(delayMs);
    }
  }

  const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

  await api
    .editMessageText(
      adminChatId,
      statusMessageId,
      TEXTS.admin.broadcast.completed(total, sent, blocked, failed, durationSec),
      { parse_mode: 'HTML' }
    )
    .catch(async () => {
      await api.sendMessage(
        adminChatId,
        TEXTS.admin.broadcast.completed(total, sent, blocked, failed, durationSec),
        { parse_mode: 'HTML' }
      );
    });

  logger.info('Broadcast finished', { total, sent, blocked, failed, durationSec });
  return { total, sent, blocked, failed, durationSec };
}
