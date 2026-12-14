import { InputFile, type Api } from 'grammy';
import { logger } from './logger';

interface CachedPoster {
  buffer: Buffer;
  contentType: string;
  cachedAt: number;
}

const MAX_CACHE_ENTRIES = 120;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const posterCache = new Map<string, CachedPoster>();

function detectContentType(filePath: string | undefined): string {
  const lower = (filePath ?? '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export async function uploadPosterToTelegram(
  api: Api,
  adminChatId: bigint,
  buffer: Buffer,
  filename: string
): Promise<string> {
  const sent = await api.sendPhoto(Number(adminChatId), new InputFile(buffer, filename), {
    disable_notification: true,
  });

  const largestPhoto = sent.photo[sent.photo.length - 1];
  if (!largestPhoto) {
    throw new Error('Telegram did not return photo file_id');
  }

  // Clean up temporary upload message in admin's chat; file_id stays valid on Telegram servers
  await api.deleteMessage(Number(adminChatId), sent.message_id).catch(() => undefined);

  // Prime in-memory cache immediately
  posterCache.set(largestPhoto.file_id, {
    buffer,
    contentType: detectContentType(filename),
    cachedAt: Date.now(),
  });

  return largestPhoto.file_id;
}

export async function getPosterFromTelegram(
  botToken: string,
  api: Api,
  fileId: string
): Promise<{ buffer: Buffer; contentType: string }> {
  const existing = posterCache.get(fileId);
  if (existing && Date.now() - existing.cachedAt < CACHE_TTL_MS) {
    // Refresh LRU order
    posterCache.delete(fileId);
    posterCache.set(fileId, existing);
    return { buffer: existing.buffer, contentType: existing.contentType };
  }

  const fileInfo = await api.getFile(fileId);
  if (!fileInfo.file_path) {
    throw new Error('Telegram file_path missing');
  }

  const fileUrl = `https://api.telegram.org/file/bot${botToken}/${fileInfo.file_path}`;
  const response = await fetch(fileUrl);
  if (!response.ok) {
    logger.warn('Failed to fetch poster from Telegram CDN', {
      status: response.status,
      fileId,
    });
    throw new Error(`Telegram file download failed with ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const contentType = response.headers.get('content-type') || detectContentType(fileInfo.file_path);

  if (posterCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = posterCache.keys().next().value;
    if (oldestKey) posterCache.delete(oldestKey);
  }

  posterCache.set(fileId, {
    buffer,
    contentType,
    cachedAt: Date.now(),
  });

  return { buffer, contentType };
}
