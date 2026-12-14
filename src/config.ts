import 'dotenv/config';
import { createHash } from 'crypto';

export interface AppConfig {
  botToken: string;
  adminIds: bigint[];
  databaseUrl: string;
  port: number;
  storageChannelId?: string;
  webappUrl?: string;
  webhookSecret?: string;
  useWebhook: boolean;
  rateLimitMs: number;
  broadcastBatchSize: number;
  broadcastDelayMs: number;
  pageSize: number;
}

export function parseAdminIds(adminId: string | undefined, legacyAdminIds?: string): bigint[] {
  const raw = adminId?.trim() || legacyAdminIds?.trim();
  if (!raw) return [];

  const values = raw.split(',').map((id) => id.trim());
  if (values.length !== 1 || !/^\d+$/.test(values[0]) || BigInt(values[0]) <= 0n) {
    throw new Error('Set exactly one positive Telegram ID in ADMIN_ID.');
  }

  return [BigInt(values[0])];
}

function parseStorageChannelId(raw: string | undefined): string | undefined {
  const channelId = raw?.trim();
  if (!channelId) return undefined;
  if (!/^(?:-?\d+|@[A-Za-z0-9_]{5,32})$/.test(channelId)) {
    throw new Error('STORAGE_CHANNEL_ID must be a numeric Telegram chat ID or channel username.');
  }
  return channelId;
}

function parsePort(raw: string | undefined): number {
  if (!raw) return 3000;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0 || num > 65535) {
    throw new Error(`Invalid PORT value: "${raw}"`);
  }
  return num;
}

function normalizeBaseUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withProtocol);
  if (parsed.protocol !== 'https:') {
    throw new Error('WEBAPP_URL must use HTTPS.');
  }
  if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('WEBAPP_URL must be a domain URL without a path, query, or fragment.');
  }
  return parsed.origin;
}

export function loadConfig(): AppConfig {
  const botToken = process.env.BOT_TOKEN?.trim();
  if (!botToken) {
    throw new Error('BOT_TOKEN environment variable is required.');
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required.');
  }

  const adminIds = parseAdminIds(process.env.ADMIN_ID, process.env.ADMIN_IDS);
  const port = parsePort(process.env.PORT);
  const storageChannelId = parseStorageChannelId(process.env.STORAGE_CHANNEL_ID);

  const railwayDomain = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  const webappUrl =
    normalizeBaseUrl(process.env.WEBAPP_URL) ||
    normalizeBaseUrl(process.env.WEBHOOK_URL) ||
    (railwayDomain ? `https://${railwayDomain}` : undefined);

  const webhookSecret =
    process.env.WEBHOOK_SECRET?.trim() ||
    createHash('sha256').update(`kinozal-webhook:${botToken}`).digest('hex');
  const mode = process.env.BOT_MODE?.trim().toLowerCase();

  // Default to webhook mode when WEBAPP_URL / Railway domain is configured (unless explicitly forced to polling)
  const useWebhook = mode === 'polling' ? false : Boolean(webappUrl);

  return {
    botToken,
    adminIds,
    databaseUrl,
    port,
    storageChannelId,
    webappUrl,
    webhookSecret,
    useWebhook,
    rateLimitMs: 1000,
    broadcastBatchSize: 25,
    broadcastDelayMs: 1050,
    pageSize: 12,
  };
}
