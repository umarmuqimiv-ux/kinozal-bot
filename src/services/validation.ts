export function parsePositiveInt(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

export function parseTelegramId(input: string): bigint | null {
  const trimmed = input.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  try {
    const id = BigInt(trimmed);
    return id > 0n ? id : null;
  } catch {
    return null;
  }
}

export function parseMovieYear(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d{4}$/.test(trimmed)) return null;
  const year = Number(trimmed);
  if (year < 1888 || year > 2100) return null;
  return year;
}

export function isValidUrl(input: string): boolean {
  const trimmed = input.trim();
  return /^https?:\/\/\S+$/i.test(trimmed);
}

export function normalizeText(input: string, minLen: number, maxLen: number): string | null {
  const trimmed = input.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) return null;
  return trimmed;
}

export function normalizeChannelIdentifier(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Accept @username or numeric -100... chat ID
  if (/^@[a-zA-Z0-9_]{5,}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^-100\d{5,}$/.test(trimmed) || /^-\d{5,}$/.test(trimmed)) {
    return trimmed;
  }
  // Also accept t.me/username links and convert to @username
  const match = trimmed.match(/^https?:\/\/t\.me\/([a-zA-Z0-9_]{5,})\/?$/i);
  if (match) {
    return `@${match[1]}`;
  }
  return null;
}
