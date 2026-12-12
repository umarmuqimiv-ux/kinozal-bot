import { createHash } from 'crypto';
import type { Movie } from '@prisma/client';
import { prisma } from '../db/prisma';
import { calculatePagination, type PaginationMeta } from './pagination';

export interface CreateMovieInput {
  code: number;
  fileId: string;
  fileType: 'video' | 'document';
  title: string;
  description: string;
  genre: string;
  year: number;
  language: string;
  quality: string;
}

export type UpdateMovieInput = Partial<CreateMovieInput>;

export interface PaginatedMovies {
  items: Movie[];
  meta: PaginationMeta;
}

export function extractUniqueGenres(rawGenres: string[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of rawGenres) {
    const parts = raw
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    for (const part of parts) {
      const lower = part.toLowerCase();
      if (!seen.has(lower)) {
        seen.set(lower, part);
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'uz'));
}

export function hashGenreKey(genre: string): string {
  return createHash('sha256').update(genre.toLowerCase()).digest('hex').slice(0, 10);
}

export async function getNextAvailableCode(): Promise<number> {
  const result = await prisma.movie.aggregate({
    _max: { code: true },
  });
  const maxCode = result._max.code;
  return maxCode !== null && maxCode >= 100 ? maxCode + 1 : 101;
}

export async function getMovieByCode(code: number): Promise<Movie | null> {
  return prisma.movie.findUnique({ where: { code } });
}

export async function incrementMovieViews(code: number): Promise<Movie | null> {
  try {
    return await prisma.movie.update({
      where: { code },
      data: { views: { increment: 1 } },
    });
  } catch {
    return null;
  }
}

export async function createMovie(input: CreateMovieInput): Promise<Movie> {
  return prisma.movie.create({
    data: {
      code: input.code,
      fileId: input.fileId,
      fileType: input.fileType,
      title: input.title,
      description: input.description,
      genre: input.genre,
      year: input.year,
      language: input.language,
      quality: input.quality,
    },
  });
}

export async function updateMovie(code: number, input: UpdateMovieInput): Promise<Movie> {
  return prisma.movie.update({
    where: { code },
    data: input,
  });
}

export async function deleteMovie(code: number): Promise<Movie> {
  return prisma.movie.delete({
    where: { code },
  });
}

export async function searchMoviesByTitle(
  query: string,
  page: number,
  pageSize: number
): Promise<PaginatedMovies> {
  const cleanQuery = query.trim();
  const where = {
    title: {
      contains: cleanQuery,
      mode: 'insensitive' as const,
    },
  };

  const totalItems = await prisma.movie.count({ where });
  const meta = calculatePagination(totalItems, page, pageSize);

  const items =
    totalItems > 0
      ? await prisma.movie.findMany({
          where,
          orderBy: [{ views: 'desc' }, { addedAt: 'desc' }],
          skip: meta.skip,
          take: meta.pageSize,
        })
      : [];

  return { items, meta };
}

export async function getAllGenres(): Promise<Array<{ name: string; key: string }>> {
  const rows = await prisma.movie.findMany({
    select: { genre: true },
    distinct: ['genre'],
  });
  const genres = extractUniqueGenres(rows.map((r) => r.genre));
  return genres.map((name) => ({ name, key: hashGenreKey(name) }));
}

export async function resolveGenreByKey(key: string): Promise<string | null> {
  const genres = await getAllGenres();
  const found = genres.find((g) => g.key === key);
  return found?.name ?? null;
}

export async function getMoviesByGenre(
  genre: string,
  page: number,
  pageSize: number
): Promise<PaginatedMovies> {
  const where = {
    genre: {
      contains: genre,
      mode: 'insensitive' as const,
    },
  };

  const totalItems = await prisma.movie.count({ where });
  const meta = calculatePagination(totalItems, page, pageSize);

  const items =
    totalItems > 0
      ? await prisma.movie.findMany({
          where,
          orderBy: [{ addedAt: 'desc' }, { views: 'desc' }],
          skip: meta.skip,
          take: meta.pageSize,
        })
      : [];

  return { items, meta };
}

export async function getNewMovies(page: number, pageSize: number): Promise<PaginatedMovies> {
  const totalItems = await prisma.movie.count();
  const meta = calculatePagination(totalItems, page, pageSize);

  const items =
    totalItems > 0
      ? await prisma.movie.findMany({
          orderBy: { addedAt: 'desc' },
          skip: meta.skip,
          take: meta.pageSize,
        })
      : [];

  return { items, meta };
}

export async function getTopMovies(page: number, pageSize: number): Promise<PaginatedMovies> {
  const totalItems = await prisma.movie.count();
  const meta = calculatePagination(totalItems, page, pageSize);

  const items =
    totalItems > 0
      ? await prisma.movie.findMany({
          orderBy: [{ views: 'desc' }, { addedAt: 'desc' }],
          skip: meta.skip,
          take: meta.pageSize,
        })
      : [];

  return { items, meta };
}

export async function getMovieStats(): Promise<{
  totalMovies: number;
  topMovies: Array<{ code: number; title: string; views: number }>;
}> {
  const [totalMovies, topMovies] = await Promise.all([
    prisma.movie.count(),
    prisma.movie.findMany({
      select: { code: true, title: true, views: true },
      orderBy: [{ views: 'desc' }, { addedAt: 'desc' }],
      take: 10,
    }),
  ]);

  return { totalMovies, topMovies };
}
