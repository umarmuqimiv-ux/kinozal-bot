import type { Api } from 'grammy';
import { describe, expect, it, vi } from 'vitest';
import { backupTelegramMessage } from '../src/services/storageService';

describe('Telegram media backups', () => {
  it('accepts uploads without a backup channel', async () => {
    const copyMessage = vi.fn();
    const api = { copyMessage } as unknown as Api;

    await expect(backupTelegramMessage(api, undefined, 123, 456)).resolves.toBeNull();
    expect(copyMessage).not.toHaveBeenCalled();
  });

  it('copies uploaded messages when an optional backup channel is configured', async () => {
    const copyMessage = vi.fn().mockResolvedValue({ message_id: 789 });
    const api = { copyMessage } as unknown as Api;

    await expect(backupTelegramMessage(api, '-100123', 123, 456)).resolves.toBe(789);
    expect(copyMessage).toHaveBeenCalledWith('-100123', 123, 456);
  });
});
