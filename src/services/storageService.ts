import type { Api } from 'grammy';

export async function backupTelegramMessage(
  api: Api,
  storageChannelId: string | undefined,
  sourceChatId: number,
  sourceMessageId: number
): Promise<number | null> {
  if (!storageChannelId) return null;
  const copied = await api.copyMessage(storageChannelId, sourceChatId, sourceMessageId);
  return copied.message_id;
}
