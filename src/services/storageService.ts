import type { Api } from 'grammy';

export async function backupTelegramMessage(
  api: Api,
  storageChannelId: string | undefined,
  sourceChatId: number,
  sourceMessageId: number
): Promise<number> {
  if (!storageChannelId) {
    throw new Error('STORAGE_CHANNEL_ID is required before accepting movie or episode uploads.');
  }
  const copied = await api.copyMessage(storageChannelId, sourceChatId, sourceMessageId);
  return copied.message_id;
}
