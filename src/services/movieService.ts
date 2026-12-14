import { createHash } from 'crypto';
import type { Movie } from '@prisma/client';
import { prisma } from '../db/prisma';
import { calculatePagination, type PaginationMeta } from './pagination';

export interface CreateMovieInput {
  code?: number;
  fileId: string;
  fileType: 'video' | 'document';
  title: string;
  description: string;
  genre: string;
  year: number;
  language: string;
  quality: string;
  duration?: number | null;
  storageMessageId?: number | null;
  posterFileId?: string | null;
  videoUrl?: string | null;
  collectionId?: number | null;
  isPublished?: boolean;
  isFeatured?: boolean;
}

export type UpdateMovieInput = Partial<CreateMovieInput> & { collectionIds?: number[] };

export interface PaginatedMovies {
  items: Movie[];
  meta: PaginationMeta;
}

export interface SerializedMovie {
  id: number;
  code: number;
  title: string;
  description: string;
  genre: string;
  year: number;
  language: string;
  quality: string;
  duration: number | null;
  fileSize: number | null;
  collectionId: number | null;
  collectionIds?: number[];
  posterUrl: string | null;
  posterFileId: string | null;
  videoUrl: string | null;
  hasTelegramFile: boolean;
  isPublished: boolean;
  isFeatured: boolean;
  views: number;
  addedAt: string;
  isFavorite?: boolean;
  isWatched?: boolean;
}

export function serializeMovie(
  movie: Movie,
  options?: { isFavorite?: boolean; isWatched?: boolean; collectionIds?: number[] }
): SerializedMovie {
  return {
    id: movie.id,
    code: movie.code,
    title: movie.title,
    description: movie.description,
    genre: movie.genre,
    year: movie.year,
    language: movie.language,
    quality: movie.quality,
    duration: movie.duration,
    fileSize: movie.fileSize === null ? null : Number(movie.fileSize),
    collectionId: movie.collectionId,
    collectionIds: options?.collectionIds ?? (movie.collectionId === null ? [] : [movie.collectionId]),
    posterUrl: movie.posterFileId ? `/api/posters/${encodeURIComponent(movie.posterFileId)}` : null,
    posterFileId: movie.posterFileId,
    videoUrl: movie.videoUrl,
    hasTelegramFile: Boolean(movie.fileId),
    isPublished: movie.isPublished,
    isFeatured: movie.isFeatured,
    views: movie.views,
    addedAt: movie.addedAt.toISOString(),
    ...(options?.isFavorite !== undefined ? { isFavorite: options.isFavorite } : {}),
    ...(options?.isWatched !== undefined ? { isWatched: options.isWatched } : {}),
  };
}

export async function isMovieWatched(userId: bigint, movieId: number): Promise<boolean> {
  const progress = await prisma.watchProgress.findFirst({
    where: { userId, movieId, watched: true },
    select: { id: true },
  });
  return progress !== null;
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
  const [movieResult, seriesResult] = await Promise.all([
    prisma.movie.aggregate({ _max: { code: true } }),
    prisma.series.aggregate({ _max: { code: true } }),
  ]);
  const maxCode = Math.max(movieResult._max.code ?? 100, seriesResult._max.code ?? 100);
  return maxCode + 1;
}

export async function getMovieByCode(code: number): Promise<Movie | null> {
  return prisma.movie.findUnique({ where: { code } });
}

export async function getMovieById(id: number): Promise<Movie | null> {
  return prisma.movie.findUnique({ where: { id } });
}

export async function incrementMovieViews(code: number): Promise<Movie> {
  return prisma.movie.update({
    where: { code },
    data: { views: { increment: 1 } },
  });
}

export async function recordMovieWatch(movieId: number, userId: bigint): Promise<Movie> {
  const now = new Date();
  const viewDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return prisma.$transaction(async (tx) => {
    const newDailyView = await tx.$executeRaw`
      INSERT INTO "View" ("userId", "movieId", "viewDate")
      VALUES (${userId}, ${movieId}, ${viewDate})
      ON CONFLICT ("userId", "movieId", "viewDate")
      WHERE "movieId" IS NOT NULL
      DO NOTHING
    `;
    if (newDailyView > 0) {
      await tx.movie.update({
        where: { id: movieId },
        data: { views: { increment: 1 } },
      });
    }

    await tx.$executeRaw`
      INSERT INTO "WatchProgress" ("userId", "movieId", "watched", "lastOpenedAt")
      VALUES (${userId}, ${movieId}, true, ${now})
      ON CONFLICT ("userId", "movieId")
      WHERE "movieId" IS NOT NULL
      DO UPDATE SET "watched" = true, "lastOpenedAt" = EXCLUDED."lastOpenedAt"
    `;
    await tx.watchHistory.create({ data: { userId, movieId } });
    return tx.movie.findUniqueOrThrow({ where: { id: movieId } });
  });
}

export async function createDraftMovieFromBot(params: {
  fileId: string;
  fileType: 'video' | 'document';
  title: string;
  durationSec?: number;
  fileSize?: number;
  storageMessageId?: number | null;
}): Promise<Movie> {
  const code = await getNextAvailableCode();
  const durationMinutes =
    params.durationSec && params.durationSec > 0 ? Math.max(1, Math.round(params.durationSec / 60)) : null;

  return prisma.movie.create({
    data: {
      code,
      fileId: params.fileId,
      fileType: params.fileType,
      storageMessageId: params.storageMessageId ?? null,
      title: params.title.slice(0, 500) || `Kino #${code}`,
      description: '',
      genre: 'Boshqa',
      year: new Date().getFullYear(),
      language: "O'zbek tilida",
      quality: 'HD',
      duration: durationMinutes,
      fileSize: params.fileSize === undefined ? null : BigInt(params.fileSize),
      isPublished: false,
      isFeatured: false,
    },
  });
}

export async function createMovie(input: CreateMovieInput): Promise<Movie> {
  const code = input.code ?? (await getNextAvailableCode());
  return prisma.$transaction(async (tx) => {
    if (input.isFeatured) {
      await tx.movie.updateMany({
        where: { isFeatured: true },
        data: { isFeatured: false },
      });
    }
    return tx.movie.create({
      data: {
        code,
        fileId: input.fileId,
        fileType: input.fileType,
        storageMessageId: input.storageMessageId ?? null,
        title: input.title,
        description: input.description,
        genre: input.genre,
        year: input.year,
        language: input.language,
        quality: input.quality,
        duration: input.duration ?? null,
        posterFileId: input.posterFileId ?? null,
        videoUrl: input.videoUrl ?? null,
        isPublished: input.isPublished ?? true,
        isFeatured: input.isFeatured ?? false,
      },
    });
  });
}

export async function updateMovie(code: number, input: UpdateMovieInput): Promise<Movie> {
  return prisma.$transaction(async (tx) => {
    if (input.isFeatured) {
      await tx.movie.updateMany({
        where: { isFeatured: true, NOT: { code } },
        data: { isFeatured: false },
      });
    }
    return tx.movie.update({
      where: { code },
      data: input,
    });
  });
}

export async function updateMovieById(id: number, input: UpdateMovieInput): Promise<Movie> {
  return prisma.$transaction(async (tx) => {
    const { collectionIds, ...movieData } = input;
    if (input.isFeatured) {
      await tx.movie.updateMany({
        where: { isFeatured: true, NOT: { id } },
        data: { isFeatured: false },
      });
    }
    const movie = await tx.movie.update({
      where: { id },
      data: {
        ...movieData,
        ...(collectionIds !== undefined ? { collectionId: null } : {}),
      },
    });
    if (collectionIds !== undefined) {
      await tx.collectionItem.deleteMany({ where: { movieId: id } });
      if (collectionIds.length > 0) {
        await tx.collectionItem.createMany({
          data: collectionIds.map((collectionId) => ({ collectionId, movieId: id })),
        });
      }
    }
    return movie;
  });
}

export async function deleteMovie(code: number): Promise<Movie> {
  return prisma.movie.delete({ where: { code } });
}

export async function deleteMovieById(id: number): Promise<Movie> {
  return prisma.movie.delete({ where: { id } });
}

export async function searchMoviesByTitle(
  query: string,
  page: number,
  pageSize: number,
  publishedOnly = true
): Promise<PaginatedMovies> {
  const cleanQuery = query.trim();
  const where = {
    ...(publishedOnly ? { isPublished: true } : {}),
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

export async function queryPublishedMovies(params: {
  q?: string;
  genre?: string;
  year?: number;
  language?: string;
  sort?: 'newest' | 'top';
  page: number;
  pageSize: number;
}): Promise<PaginatedMovies> {
  const where: Record<string, unknown> = {
    isPublished: true,
  };

  if (params.q && params.q.trim()) {
    where.title = { contains: params.q.trim(), mode: 'insensitive' };
  }
  if (params.genre && params.genre.trim()) {
    where.genre = { contains: params.genre.trim(), mode: 'insensitive' };
  }
  if (params.year) {
    where.year = params.year;
  }
  if (params.language && params.language.trim()) {
    where.language = { contains: params.language.trim(), mode: 'insensitive' };
  }

  const totalItems = await prisma.movie.count({ where });
  const meta = calculatePagination(totalItems, params.page, params.pageSize);

  const orderBy =
    params.sort === 'top'
      ? [{ views: 'desc' as const }, { addedAt: 'desc' as const }]
      : [{ addedAt: 'desc' as const }, { views: 'desc' as const }];

  const items =
    totalItems > 0
      ? await prisma.movie.findMany({
          where,
          orderBy,
          skip: meta.skip,
          take: meta.pageSize,
        })
      : [];

  return { items, meta };
}

export async function getAllGenres(publishedOnly = true): Promise<Array<{ name: string; key: string }>> {
  const rows = await prisma.movie.findMany({
    where: publishedOnly ? { isPublished: true } : undefined,
    select: { genre: true },
    distinct: ['genre'],
  });
  const genres = extractUniqueGenres(rows.map((r) => r.genre));
  return genres.map((name) => ({ name, key: hashGenreKey(name) }));
}

export async function resolveGenreByKey(key: string): Promise<string | null> {
  const genres = await getAllGenres(true);
  const found = genres.find((g) => g.key === key);
  return found?.name ?? null;
}

export async function getMoviesByGenre(
  genre: string,
  page: number,
  pageSize: number
): Promise<PaginatedMovies> {
  return queryPublishedMovies({ genre, page, pageSize, sort: 'newest' });
}

export async function getNewMovies(page: number, pageSize: number): Promise<PaginatedMovies> {
  return queryPublishedMovies({ page, pageSize, sort: 'newest' });
}

export async function getTopMovies(page: number, pageSize: number): Promise<PaginatedMovies> {
  return queryPublishedMovies({ page, pageSize, sort: 'top' });
}

export async function getHomeFeed() {
  const [featuredCandidate, newest, top, allPublished] = await Promise.all([
    prisma.movie.findFirst({
      where: { isPublished: true, isFeatured: true },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.movie.findMany({
      where: { isPublished: true },
      orderBy: { addedAt: 'desc' },
      take: 12,
    }),
    prisma.movie.findMany({
      where: { isPublished: true },
      orderBy: [{ views: 'desc' }, { addedAt: 'desc' }],
      take: 12,
    }),
    prisma.movie.findMany({
      where: { isPublished: true },
      orderBy: { addedAt: 'desc' },
      take: 60,
    }),
  ]);

  const featured = featuredCandidate ?? newest[0] ?? null;

  const genres = extractUniqueGenres(allPublished.map((m) => m.genre));
  const years = Array.from(new Set(allPublished.map((m) => m.year))).sort((a, b) => b - a);
  const languages = Array.from(new Set(allPublished.map((m) => m.language.trim()).filter(Boolean))).sort();

  const genreRows = genres.slice(0, 6).map((genreName) => ({
    genre: genreName,
    movies: allPublished
      .filter((m) => m.genre.toLowerCase().includes(genreName.toLowerCase()))
      .slice(0, 10)
      .map((m) => serializeMovie(m)),
  }));

  return {
    featured: featured ? serializeMovie(featured) : null,
    newest: newest.map((m) => serializeMovie(m)),
    top: top.map((m) => serializeMovie(m)),
    genreRows: genreRows.filter((row) => row.movies.length > 0),
    filters: {
      genres,
      years,
      languages,
    },
  };
}

export async function isMovieFavorited(userId: bigint, movieId: number): Promise<boolean> {
  const found = await prisma.favorite.findUnique({
    where: { userId_movieId: { userId, movieId } },
    select: { movieId: true },
  });
  return found !== null;
}

export async function toggleFavorite(userId: bigint, movieId: number): Promise<boolean> {
  const existing = await prisma.favorite.findUnique({
    where: { userId_movieId: { userId, movieId } },
  });

  if (existing) {
    await prisma.favorite.delete({
      where: { userId_movieId: { userId, movieId } },
    });
    return false;
  }

  await prisma.favorite.create({
    data: { userId, movieId },
  });
  return true;
}

export async function getUserFavorites(userId: bigint): Promise<SerializedMovie[]> {
  const rows = await prisma.favorite.findMany({
    where: { userId, movie: { isPublished: true } },
    include: { movie: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return rows.map((r) => serializeMovie(r.movie, { isFavorite: true }));
}

export async function getUserWatchHistory(userId: bigint): Promise<Array<SerializedMovie & { watchedAt: string }>> {
  const rows = await prisma.watchHistory.findMany({
    where: { userId, movie: { isPublished: true } },
    include: { movie: true },
    orderBy: { watchedAt: 'desc' },
    take: 50,
  });

  // Deduplicate keeping most recent watch per movie
  const seen = new Set<number>();
  const result: Array<SerializedMovie & { watchedAt: string }> = [];
  for (const row of rows) {
    if (seen.has(row.movieId)) continue;
    seen.add(row.movieId);
    result.push({
      ...serializeMovie(row.movie),
      watchedAt: row.watchedAt.toISOString(),
    });
  }
  return result;
}

export async function listAdminMovies(status: 'all' | 'draft' | 'published' = 'all') {
  const where =
    status === 'draft'
      ? { isPublished: false }
      : status === 'published'
        ? { isPublished: true }
        : undefined;

  const movies = await prisma.movie.findMany({
    where,
    orderBy: [{ isPublished: 'asc' }, { addedAt: 'desc' }],
    take: 200,
    include: {
      collectionItems: { select: { collectionId: true } },
    },
  });
  return movies.map((movie) =>
    serializeMovie(movie, {
      collectionIds: movie.collectionItems.map((item) => item.collectionId),
    })
  );
}

export async function getMovieStats(): Promise<{
  totalMovies: number;
  totalSeries: number;
  publishedMovies: number;
  draftMovies: number;
  topMovies: Array<{ id: number; code: number; title: string; views: number }>;
}> {
  const [totalMovies, totalSeries, publishedMovies, draftMovies, topMovies] = await Promise.all([
    prisma.movie.count(),
    prisma.series.count(),
    prisma.movie.count({ where: { isPublished: true } }),
    prisma.movie.count({ where: { isPublished: false } }),
    prisma.movie.findMany({
      select: { id: true, code: true, title: true, views: true },
      orderBy: [{ views: 'desc' }, { addedAt: 'desc' }],
      take: 10,
    }),
  ]);

  return { totalMovies, totalSeries, publishedMovies, draftMovies, topMovies };
}

export async function getDailyActivityStats(days = 7): Promise<
  Array<{ date: string; newUsers: number; watches: number }>
> {
  const now = new Date();
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  const [users, watches] = await Promise.all([
    prisma.user.findMany({
      where: { joinedAt: { gte: start } },
      select: { joinedAt: true },
    }),
    prisma.watchHistory.findMany({
      where: { watchedAt: { gte: start } },
      select: { watchedAt: true },
    }),
  ]);

  const buckets = new Map<string, { newUsers: number; watches: number }>();
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, { newUsers: 0, watches: 0 });
  }

  for (const u of users) {
    const key = u.joinedAt.toISOString().slice(0, 10);
    const b = buckets.get(key);
    if (b) b.newUsers += 1;
  }

  for (const w of watches) {
    const key = w.watchedAt.toISOString().slice(0, 10);
    const b = buckets.get(key);
    if (b) b.watches += 1;
  }

  return Array.from(buckets.entries()).map(([date, counts]) => ({
    date,
    ...counts,
  }));
}
