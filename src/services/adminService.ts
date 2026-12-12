import type { BannedUser } from '@prisma/client';
import { prisma } from '../db/prisma';

export async function isAdmin(userId: bigint, envAdminIds: bigint[]): Promise<boolean> {
  if (envAdminIds.includes(userId)) {
    return true;
  }
  const dbAdmin = await prisma.admin.findUnique({
    where: { userId },
    select: { userId: true },
  });
  return dbAdmin !== null;
}

export async function listAdmins(
  envAdminIds: bigint[]
): Promise<Array<{ id: string; username?: string | null; isEnv: boolean }>> {
  const dbAdmins = await prisma.admin.findMany({
    orderBy: { addedAt: 'asc' },
  });

  const map = new Map<string, { id: string; username?: string | null; isEnv: boolean }>();

  for (const envId of envAdminIds) {
    const key = envId.toString();
    map.set(key, { id: key, username: null, isEnv: true });
  }

  for (const admin of dbAdmins) {
    const key = admin.userId.toString();
    const existing = map.get(key);
    map.set(key, {
      id: key,
      username: admin.username,
      isEnv: existing?.isEnv ?? false,
    });
  }

  return Array.from(map.values());
}

export async function addAdmin(
  userId: bigint,
  username?: string | null,
  addedBy?: bigint
): Promise<void> {
  await prisma.admin.upsert({
    where: { userId },
    update: { username: username ?? undefined },
    create: {
      userId,
      username: username ?? null,
      addedBy: addedBy ?? null,
    },
  });
}

export async function removeAdmin(
  userId: bigint,
  envAdminIds: bigint[]
): Promise<'removed' | 'not_found' | 'is_env'> {
  if (envAdminIds.includes(userId)) {
    return 'is_env';
  }

  try {
    await prisma.admin.delete({ where: { userId } });
    return 'removed';
  } catch {
    return 'not_found';
  }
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
  try {
    await prisma.bannedUser.delete({ where: { userId } });
    return true;
  } catch {
    return false;
  }
}
