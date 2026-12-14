import { createHmac } from 'crypto';
import { describe, expect, it } from 'vitest';
import { InitDataError, verifyTelegramInitData } from '../src/services/telegramAuth';

const BOT_TOKEN = '123456789:example-token';

function signedInitData(now: number): string {
  const fields = new URLSearchParams({
    auth_date: String(now),
    query_id: 'AAEAAExampleQuery',
    user: JSON.stringify({ id: 123456789, first_name: 'Ali', username: 'ali_uz' }),
  });
  const dataCheckString = Array.from(fields.entries())
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('\n');
  const secretKey = createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const hash = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  fields.set('hash', hash);
  return fields.toString();
}

describe('Telegram Mini App initData verification', () => {
  const now = 1_800_000_000;

  it('accepts a valid official HMAC signature and extracts the verified user', () => {
    const result = verifyTelegramInitData(signedInitData(now), BOT_TOKEN, now);
    expect(result.user).toMatchObject({
      id: 123456789n,
      firstName: 'Ali',
      username: 'ali_uz',
    });
    expect(result.authDate).toBe(now);
  });

  it('rejects expired authentication data', () => {
    expect(() => verifyTelegramInitData(signedInitData(now - 86_401), BOT_TOKEN, now)).toThrow(
      InitDataError
    );
  });

  it('rejects payload tampering even when the user object remains valid JSON', () => {
    const tampered = signedInitData(now).replace('first_name%22%3A%22Ali', 'first_name%22%3A%22Eve');
    expect(() => verifyTelegramInitData(tampered, BOT_TOKEN, now)).toThrow(
      'Invalid initData signature'
    );
  });
});
