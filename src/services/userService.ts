import { prisma } from '../db/prisma';

export interface UpsertUserInput {
  id: bigint;
  username?: string | null;
  firstName: string;
}

export async function upsertUser(input: UpsertUserInput): Promise<void> {
  await prisma.user.upsert({
    where: { id: input.id },
    update: {
      username: input.username ?? null,
      firstName: input.firstName,
    },
    create: {
      id: input.id,
      username: input.username ?? null,
      firstName: input.firstName,
    },
  });
}

export async function getUserStats(): Promise<{
  totalUsers: number;
  todayUsers: number;
  weekUsers: number;
  bannedCount: number;
}> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [totalUsers, todayUsers, weekUsers, bannedCount] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({
      where: { joinedAt: { gte: startOfToday } },
    }),
    prisma.user.count({
      where: { joinedAt: { gte: sevenDaysAgo } },
    }),
    prisma.bannedUser.count(),
  ]);

  return { totalUsers, todayUsers, weekUsers, bannedCount };
}

export async function getAllUserIds(): Promise<bigint[]> {
  const users = await prisma.user.findMany({
    select: { id: true },
    orderBy: { joinedAt: 'asc' },
  });
  return users.map((u) => u.id);
}

export interface ExportableUser {
  id: bigint;
  username: string | null;
  firstName: string;
  joinedAt: Date;
}

export async function getAllUsersForExport(): Promise<ExportableUser[]> {
  return prisma.user.findMany({
    select: {
      id: true,
      username: true,
      firstName: true,
      joinedAt: true,
    },
    orderBy: { joinedAt: 'asc' },
  });
}

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function generateUsersCsv(users: ExportableUser[]): Buffer {
  const header = ['id', 'username', 'first_name', 'joined_at'].join(',');
  const rows = users.map((u) =>
    [
      csvEscape(u.id.toString()),
      csvEscape(u.username ?? ''),
      csvEscape(u.firstName),
      csvEscape(u.joinedAt.toISOString()),
    ].join(',')
  );

  // Add UTF-8 BOM for proper display of Unicode characters in spreadsheet apps
  const csvString = '\uFEFF' + [header, ...rows].join('\r\n');
  return Buffer.from(csvString, 'utf-8');
}
