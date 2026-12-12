import { describe, expect, it, vi } from 'vitest';
import type { Channel } from '@prisma/client';
import {
  checkUserSubscription,
  isMemberStatusSubscribed,
} from '../src/services/channelService';

function makeChannel(id: number, chatId: string, title: string): Channel {
  return {
    id,
    chatId,
    title,
    inviteLink: `https://t.me/${chatId.replace('@', '')}`,
    createdAt: new Date(),
  };
}

describe('isMemberStatusSubscribed', () => {
  it('accepts creator, administrator, and member', () => {
    expect(isMemberStatusSubscribed('creator')).toBe(true);
    expect(isMemberStatusSubscribed('administrator')).toBe(true);
    expect(isMemberStatusSubscribed('member')).toBe(true);
  });

  it('rejects left and kicked', () => {
    expect(isMemberStatusSubscribed('left')).toBe(false);
    expect(isMemberStatusSubscribed('kicked')).toBe(false);
  });

  it('checks is_member flag for restricted status', () => {
    expect(isMemberStatusSubscribed('restricted', true)).toBe(true);
    expect(isMemberStatusSubscribed('restricted', false)).toBe(false);
    expect(isMemberStatusSubscribed('restricted')).toBe(false);
  });
});

describe('checkUserSubscription', () => {
  it('returns subscribed when channels list is empty', async () => {
    const api = { getChatMember: vi.fn() };
    const result = await checkUserSubscription(api, 123456n, []);
    expect(result.isSubscribed).toBe(true);
    expect(result.missingChannels).toEqual([]);
    expect(api.getChatMember).not.toHaveBeenCalled();
  });

  it('detects missing channels when user is not a member', async () => {
    const ch1 = makeChannel(1, '@channel_one', 'Kanal 1');
    const ch2 = makeChannel(2, '@channel_two', 'Kanal 2');

    const api = {
      getChatMember: vi.fn(async (chatId: string | number) => {
        if (chatId === '@channel_one') {
          return { status: 'member' } as never;
        }
        return { status: 'left' } as never;
      }),
    };

    const result = await checkUserSubscription(api, 999n, [ch1, ch2]);
    expect(result.isSubscribed).toBe(false);
    expect(result.missingChannels).toEqual([ch2]);
    expect(result.erroredChannels).toEqual([]);
  });

  it('gracefully handles getChatMember errors when bot is not admin in a channel', async () => {
    const ch1 = makeChannel(1, '@broken_channel', 'Broken');
    const ch2 = makeChannel(2, '@working_channel', 'Working');

    const api = {
      getChatMember: vi.fn(async (chatId: string | number) => {
        if (chatId === '@broken_channel') {
          throw new Error('Forbidden: bot is not a member of the channel chat');
        }
        return { status: 'member' } as never;
      }),
    };

    const result = await checkUserSubscription(api, 999n, [ch1, ch2]);
    expect(result.isSubscribed).toBe(true);
    expect(result.missingChannels).toEqual([]);
    expect(result.erroredChannels).toEqual([ch1]);
  });
});
