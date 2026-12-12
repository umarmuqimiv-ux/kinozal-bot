import type { Channel } from '@prisma/client';
import type { Api } from 'grammy';
import { prisma } from '../db/prisma';
import { logger } from './logger';

export interface SubscriptionCheckApi {
  getChatMember: Pick<Api, 'getChatMember'>['getChatMember'];
}

export interface SubscriptionCheckResult {
  isSubscribed: boolean;
  missingChannels: Channel[];
  erroredChannels: Channel[];
}

const SUBSCRIBED_STATUSES = new Set(['creator', 'administrator', 'member']);

export function isMemberStatusSubscribed(status: string, isMemberFlag?: boolean): boolean {
  if (SUBSCRIBED_STATUSES.has(status)) {
    return true;
  }
  if (status === 'restricted') {
    return Boolean(isMemberFlag);
  }
  return false;
}

export async function listChannels(): Promise<Channel[]> {
  return prisma.channel.findMany({
    orderBy: { createdAt: 'asc' },
  });
}

export async function getChannelById(id: number): Promise<Channel | null> {
  return prisma.channel.findUnique({ where: { id } });
}

export async function getChannelByChatId(chatId: string): Promise<Channel | null> {
  return prisma.channel.findUnique({ where: { chatId } });
}

export async function addChannel(input: {
  chatId: string;
  title: string;
  inviteLink: string;
}): Promise<Channel> {
  return prisma.channel.create({
    data: {
      chatId: input.chatId,
      title: input.title,
      inviteLink: input.inviteLink,
    },
  });
}

export async function removeChannel(id: number): Promise<Channel> {
  return prisma.channel.delete({ where: { id } });
}

export async function verifyBotIsChannelAdmin(
  api: Pick<Api, 'getChat' | 'getChatMember' | 'getMe'>,
  chatIdentifier: string
): Promise<{ ok: true; chatId: string; title: string; inviteLink?: string } | { ok: false; error: unknown }> {
  try {
    const [chat, me] = await Promise.all([api.getChat(chatIdentifier), api.getMe()]);
    const member = await api.getChatMember(chat.id, me.id);

    if (member.status !== 'administrator' && member.status !== 'creator') {
      return { ok: false, error: new Error(`Bot status is ${member.status}`) };
    }

    const title = 'title' in chat && chat.title ? chat.title : chatIdentifier;
    const username = 'username' in chat && chat.username ? chat.username : undefined;
    const inviteLink =
      ('invite_link' in chat && typeof chat.invite_link === 'string' && chat.invite_link) ||
      (username ? `https://t.me/${username}` : undefined);

    return {
      ok: true,
      chatId: String(chat.id),
      title,
      inviteLink,
    };
  } catch (err) {
    return { ok: false, error: err };
  }
}

export async function checkUserSubscription(
  api: SubscriptionCheckApi,
  userId: bigint | number,
  channels?: Channel[]
): Promise<SubscriptionCheckResult> {
  const targetChannels = channels ?? (await listChannels());
  if (targetChannels.length === 0) {
    return { isSubscribed: true, missingChannels: [], erroredChannels: [] };
  }

  const missingChannels: Channel[] = [];
  const erroredChannels: Channel[] = [];
  const numericUserId = Number(userId);

  for (const channel of targetChannels) {
    try {
      const member = await api.getChatMember(channel.chatId, numericUserId);
      const isMemberFlag = 'is_member' in member ? Boolean(member.is_member) : undefined;
      if (!isMemberStatusSubscribed(member.status, isMemberFlag)) {
        missingChannels.push(channel);
      }
    } catch (err) {
      // If bot is not admin or channel is unreachable, log and do not lock out the user
      logger.warn('Failed to check channel membership (is bot still admin?)', {
        channelId: channel.id,
        chatId: channel.chatId,
        channelTitle: channel.title,
        userId: String(userId),
        error: err instanceof Error ? err.message : String(err),
      });
      erroredChannels.push(channel);
    }
  }

  return {
    isSubscribed: missingChannels.length === 0,
    missingChannels,
    erroredChannels,
  };
}
