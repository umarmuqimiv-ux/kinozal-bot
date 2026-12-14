import crypto from 'crypto';

export interface VerifiedTelegramUser {
  id: bigint;
  firstName: string;
  lastName?: string;
  username?: string;
  photoUrl?: string;
}

export interface VerifiedInitData {
  user: VerifiedTelegramUser;
  authDate: number;
  startParam?: string;
}

export class InitDataError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'InitDataError';
    this.statusCode = statusCode;
  }
}

const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60; // 24 hours
const MAX_FUTURE_SKEW_SECONDS = 300; // 5 minutes clock skew tolerance

export function verifyTelegramInitData(
  rawInitData: string,
  botToken: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): VerifiedInitData {
  if (!rawInitData || typeof rawInitData !== 'string') {
    throw new InitDataError('Missing Telegram initData.');
  }

  const params = new URLSearchParams(rawInitData);
  const hash = params.get('hash');
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) {
    throw new InitDataError('Invalid or missing initData hash.');
  }

  const authDateRaw = params.get('auth_date');
  if (!authDateRaw || !/^\d+$/.test(authDateRaw)) {
    throw new InitDataError('Missing or invalid auth_date.');
  }

  const authDate = Number(authDateRaw);
  if (nowSeconds - authDate > MAX_AUTH_AGE_SECONDS) {
    throw new InitDataError('Telegram auth_date has expired.');
  }
  if (authDate - nowSeconds > MAX_FUTURE_SKEW_SECONDS) {
    throw new InitDataError('Telegram auth_date is in the future.');
  }

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== 'hash') {
      pairs.push(`${key}=${value}`);
    }
  });
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  const expectedHashHex = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  const receivedBuf = Buffer.from(hash, 'hex');

  if (
    expectedBuf.length !== receivedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, receivedBuf)
  ) {
    throw new InitDataError('Invalid initData signature.');
  }

  const userRaw = params.get('user');
  if (!userRaw) {
    throw new InitDataError('Missing user payload in initData.');
  }

  let parsedUser: Record<string, unknown>;
  try {
    parsedUser = JSON.parse(userRaw) as Record<string, unknown>;
  } catch {
    throw new InitDataError('Invalid user JSON in initData.');
  }

  const rawId = parsedUser.id;
  if (
    (typeof rawId !== 'number' && typeof rawId !== 'string') ||
    !/^\d+$/.test(String(rawId))
  ) {
    throw new InitDataError('Invalid user ID in initData.');
  }

  return {
    user: {
      id: BigInt(rawId),
      firstName:
        typeof parsedUser.first_name === 'string' && parsedUser.first_name.trim()
          ? parsedUser.first_name.trim()
          : 'Foydalanuvchi',
      lastName: typeof parsedUser.last_name === 'string' ? parsedUser.last_name : undefined,
      username: typeof parsedUser.username === 'string' ? parsedUser.username : undefined,
      photoUrl: typeof parsedUser.photo_url === 'string' ? parsedUser.photo_url : undefined,
    },
    authDate,
    startParam: params.get('start_param') ?? undefined,
  };
}
