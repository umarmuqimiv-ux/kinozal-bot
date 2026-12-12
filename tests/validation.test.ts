import { describe, expect, it } from 'vitest';
import {
  isValidUrl,
  normalizeChannelIdentifier,
  parseMovieYear,
  parsePositiveInt,
  parseTelegramId,
} from '../src/services/validation';
import { generateUsersCsv } from '../src/services/userService';

describe('validation helpers', () => {
  it('parses positive integers cleanly', () => {
    expect(parsePositiveInt('101')).toBe(101);
    expect(parsePositiveInt(' 42 ')).toBe(42);
    expect(parsePositiveInt('0')).toBeNull();
    expect(parsePositiveInt('-5')).toBeNull();
    expect(parsePositiveInt('abc')).toBeNull();
  });

  it('parses Telegram numeric IDs as BigInt', () => {
    expect(parseTelegramId('6543219870')).toBe(6543219870n);
    expect(parseTelegramId('0')).toBeNull();
    expect(parseTelegramId('invalid')).toBeNull();
  });

  it('validates movie release years', () => {
    expect(parseMovieYear('2024')).toBe(2024);
    expect(parseMovieYear('1888')).toBe(1888);
    expect(parseMovieYear('1800')).toBeNull();
    expect(parseMovieYear('24')).toBeNull();
  });

  it('normalizes channel identifiers and URLs', () => {
    expect(normalizeChannelIdentifier('@kinozal_uz')).toBe('@kinozal_uz');
    expect(normalizeChannelIdentifier('https://t.me/kinozal_uz')).toBe('@kinozal_uz');
    expect(normalizeChannelIdentifier('-1001234567890')).toBe('-1001234567890');
    expect(normalizeChannelIdentifier('bad')).toBeNull();
    expect(isValidUrl('https://t.me/+AbCdEfG')).toBe(true);
    expect(isValidUrl('not-a-url')).toBe(false);
  });
});

describe('generateUsersCsv', () => {
  it('formats users with proper CSV escaping and UTF-8 BOM', () => {
    const buf = generateUsersCsv([
      {
        id: 123456789n,
        username: 'ali_uz',
        firstName: 'Ali, "Kino"',
        joinedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ]);

    const csv = buf.toString('utf-8');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('id,username,first_name,joined_at');
    expect(csv).toContain('123456789,ali_uz,"Ali, ""Kino""",2026-01-01T10:00:00.000Z');
  });
});
