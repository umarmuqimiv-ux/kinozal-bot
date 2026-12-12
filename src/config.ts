import 'dotenv/config';

export interface AppConfig {
  botToken: string;
  adminIds: bigint[];
  databaseUrl: string;
  port?: number;
  webhookUrl?: string;
  webhookSecret?: string;
  useWebhook: boolean;
  rateLimitMs: number;
  broadcastBatchSize: number;
  broadcastDelayMs: number;
  pageSize: number;
}

function parseAdminIds(raw: string | undefined): bigint[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id))
    .map((id) => BigInt(id));
}

function parsePort(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0 || num > 65535) {
    throw new Error(`Invalid PORT value: "${raw}"`);
  }
  return num;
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

  const adminIds = parseAdminIds(process.env.ADMIN_IDS);
  const port = parsePort(process.env.PORT);
  const webhookUrl = process.env.WEBHOOK_URL?.trim() || undefined;
  const webhookSecret = process.env.WEBHOOK_SECRET?.trim() || undefined;
  const mode = process.env.BOT_MODE?.trim().toLowerCase();

  // Webhook activates when explicitly requested via BOT_MODE=webhook or when WEBHOOK_URL is provided alongside PORT (or default port)
  const useWebhook = mode === 'webhook' || Boolean(webhookUrl);

  if (useWebhook && !webhookUrl) {
    throw new Error('WEBHOOK_URL environment variable is required when BOT_MODE=webhook.');
  }

  return {
    botToken,
    adminIds,
    databaseUrl,
    port: port ?? (useWebhook ? 3000 : undefined),
    webhookUrl,
    webhookSecret,
    useWebhook,
    rateLimitMs: 1000,
    broadcastBatchSize: 25,
    broadcastDelayMs: 1050,
    pageSize: 8,
  };
}
