import type { BannedUser } from '@prisma/client';
import { prisma } from '../db/prisma';

/**
 * Strict server-side admin verification against the single configured admin ID.
 */
export function isEnvAdmin(userId: bigint, envAdminIds: bigint[]): boolean {
  return envAdminIds.length === 1 && envAdminIds[0] === userId;
}

export async function isAdmin(userId: bigint, envAdminIds: bigint[]): Promise<boolean> {
  return isEnvAdmin(userId, envAdminIds);
}

export async function getBannedUser(userId: bigint): Promise<BannedUser | null> {
  return prisma.bannedUser.findUnique({ where: { userId } });
}

export async function banUser(
  userId: bigint,
  reason?: string | null,
  bannedBy?: bigint
): Promise<void> {
  await prisma.bannedUser.upsert({
    where: { userId },
    update: {
      reason: reason ?? null,
      bannedBy: bannedBy ?? null,
      bannedAt: new Date(),
    },
    create: {
      userId,
      reason: reason ?? null,
      bannedBy: bannedBy ?? null,
    },
  });
}

export async function unbanUser(userId: bigint): Promise<boolean> {
  const result = await prisma.bannedUser.deleteMany({ where: { userId } });
  return result.count > 0;
}

export async function listBannedUsers() {
  return prisma.bannedUser.findMany({
    orderBy: { bannedAt: 'desc' },
  });
}

export async function listRecentUsers(limit = 50) {
  const [users, banned] = await Promise.all([
    prisma.user.findMany({
      orderBy: { joinedAt: 'desc' },
      take: limit,
    }),
    prisma.bannedUser.findMany(),
  ]);

  const bannedMap = new Map(banned.map((b) => [b.userId.toString(), b]));

  return users.map((u) => {
    const ban = bannedMap.get(u.id.toString());
    return {
      id: u.id.toString(),
      username: u.username,
      firstName: u.firstName,
      joinedAt: u.joinedAt.toISOString(),
      isBanned: Boolean(ban),
      banReason: ban?.reason ?? null,
    };
  });
}
