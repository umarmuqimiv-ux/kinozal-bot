import type { StorageAdapter } from 'grammy';
import { prisma } from './prisma';
import { logger } from '../services/logger';

export class PrismaStorageAdapter<T> implements StorageAdapter<T> {
  private readonly prefix: string;

  constructor(prefix = 'sess:') {
    this.prefix = prefix;
  }

  private fullKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  async read(key: string): Promise<T | undefined> {
    try {
      const record = await prisma.session.findUnique({
        where: { key: this.fullKey(key) },
      });
      if (!record) return undefined;
      return JSON.parse(record.value) as T;
    } catch (err) {
      logger.error('Failed to read session from PostgreSQL', err, { key });
      return undefined;
    }
  }

  async write(key: string, value: T): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await prisma.session.upsert({
        where: { key: this.fullKey(key) },
        update: { value: serialized },
        create: { key: this.fullKey(key), value: serialized },
      });
    } catch (err) {
      logger.error('Failed to write session to PostgreSQL', err, { key });
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await prisma.session.deleteMany({
        where: { key: this.fullKey(key) },
      });
    } catch (err) {
      logger.error('Failed to delete session from PostgreSQL', err, { key });
    }
  }
}
