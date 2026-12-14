import type { Collection, Episode, Season, Series } from '@prisma/client';
import { prisma } from '../db/prisma';
import { calculatePagination, type PaginationMeta } from './pagination';

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface CollectionEntry {
  id: number;
  kind: 'movie' | 'series';
  code: number;
  title: string;
  createdAt: Date;
  posterFileId: string | null;
}

export interface PublicCatalogSearchResult {
  id: number;
  kind: 'movie' | 'series' | 'collection';
  code: number | null;
  title: string;
  posterFileId: string | null;
  createdAt: Date;
}

function normalizeCatalogQuery(value: string): string {
  return value
    .replace(/[’‘'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export async function searchPublicCatalog(query: string): Promise<PublicCatalogSearchResult[]> {
  const normalizedQuery = normalizeCatalogQuery(query);
  if (!normalizedQuery) return [];

  return prisma.$queryRaw<PublicCatalogSearchResult[]>`
    SELECT "id", 'movie'::text AS "kind", "code", "title", "posterFileId", "addedAt" AS "createdAt"
    FROM "Movie"
    WHERE "isPublished" = true
      AND position(
        ${normalizedQuery} in regexp_replace(
          replace(replace(replace(lower("title"), chr(39), ''), '’', ''), '‘', ''),
          '\\s+', ' ', 'g'
        )
      ) > 0
    UNION ALL
    SELECT s."id", 'series'::text AS "kind", s."code", s."title", s."posterFileId", s."createdAt"
    FROM "Series" AS s
    WHERE s."isPublished" = true
      AND (
        position(
          ${normalizedQuery} in regexp_replace(
            replace(replace(replace(lower(s."title"), chr(39), ''), '’', ''), '‘', ''),
            '\\s+', ' ', 'g'
          )
        ) > 0
        OR EXISTS (
          SELECT 1 FROM unnest(s."aliases") AS alias
          WHERE position(
            ${normalizedQuery} in regexp_replace(
              replace(replace(replace(lower(alias), chr(39), ''), '’', ''), '‘', ''),
              '\\s+', ' ', 'g'
            )
          ) > 0
        )
      )
    UNION ALL
    SELECT c."id", 'collection'::text AS "kind", NULL::integer AS "code",
      c."name" AS "title", c."coverFileId" AS "posterFileId", c."createdAt"
    FROM "Collection" AS c
    WHERE position(
      ${normalizedQuery} in regexp_replace(
        replace(replace(replace(lower(c."name"), chr(39), ''), '’', ''), '‘', ''),
        '\\s+', ' ', 'g'
      )
    ) > 0
      AND EXISTS (
        SELECT 1 FROM "CollectionItem" AS ci
        WHERE ci."collectionId" = c."id"
          AND (
            EXISTS (SELECT 1 FROM "Movie" AS m WHERE m."id" = ci."movieId" AND m."isPublished" = true)
            OR EXISTS (SELECT 1 FROM "Series" AS s WHERE s."id" = ci."seriesId" AND s."isPublished" = true)
          )
      )
    ORDER BY "createdAt" DESC, "id" DESC
    LIMIT 40
  `;
}

export async function recordEpisodeWatch(
  episodeId: number,
  seriesId: number,
  userId: bigint
): Promise<number> {
  const now = new Date();
  const viewDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return prisma.$transaction(async (tx) => {
    const newDailyView = await tx.$executeRaw`
      INSERT INTO "View" ("userId", "seriesId", "viewDate")
      VALUES (${userId}, ${seriesId}, ${viewDate})
      ON CONFLICT ("userId", "seriesId", "viewDate")
      WHERE "seriesId" IS NOT NULL
      DO NOTHING
    `;
    if (newDailyView > 0) {
      await tx.series.update({
        where: { id: seriesId },
        data: { views: { increment: 1 } },
      });
    }

    await tx.$executeRaw`
      INSERT INTO "WatchProgress" ("userId", "episodeId", "seriesId", "watched", "lastOpenedAt")
      VALUES (${userId}, ${episodeId}, ${seriesId}, true, ${now})
      ON CONFLICT ("userId", "episodeId")
      WHERE "episodeId" IS NOT NULL
      DO UPDATE SET "watched" = true, "lastOpenedAt" = EXCLUDED."lastOpenedAt"
    `;
    return newDailyView;
  });
}

export async function getUserCatalogProgress(userId: bigint) {
  const [movies, episodes] = await Promise.all([
    prisma.watchProgress.findMany({
      where: { userId, movieId: { not: null }, movie: { isPublished: true } },
      include: { movie: true },
      orderBy: { lastOpenedAt: 'desc' },
    }),
    prisma.watchProgress.findMany({
      where: { userId, episodeId: { not: null }, series: { isPublished: true } },
      select: {
        episodeId: true,
        seriesId: true,
        watched: true,
        lastOpenedAt: true,
        episode: {
          select: {
            id: true,
            number: true,
            season: { select: { id: true, number: true, seriesId: true } },
          },
        },
      },
      orderBy: { lastOpenedAt: 'desc' },
    }),
  ]);
  return {
    movies: movies.flatMap((progress) =>
      progress.movie
        ? [{
            movie: {
              id: progress.movie.id,
              title: progress.movie.title,
              posterUrl: progress.movie.posterFileId
                ? `/api/posters/${encodeURIComponent(progress.movie.posterFileId)}`
                : null,
              views: progress.movie.views,
              code: progress.movie.code,
            },
            watched: progress.watched,
            lastOpenedAt: progress.lastOpenedAt.toISOString(),
          }]
        : []
    ),
    episodes: episodes.flatMap((progress) =>
      progress.episode
        ? [{
            id: progress.episode.id,
            number: progress.episode.number,
            seasonId: progress.episode.season.id,
            seasonNumber: progress.episode.season.number,
            seriesId: progress.episode.season.seriesId,
            watched: progress.watched,
            lastOpenedAt: progress.lastOpenedAt.toISOString(),
          }]
        : []
    ),
  };
}

export async function listCollections() {
  return prisma.collection.findMany({ orderBy: { name: 'asc' } });
}

export async function listAdminCollections() {
  const collections = await prisma.collection.findMany({
    orderBy: { name: 'asc' },
    include: {
      items: {
        select: { movieId: true, seriesId: true },
      },
    },
  });
  return collections.map(({ items, ...collection }) => ({
    ...collection,
    _count: {
      movies: items.filter((item) => item.movieId !== null).length,
      series: items.filter((item) => item.seriesId !== null).length,
    },
  }));
}

export async function getAdminCollectionContents(id: number) {
  const collection = await prisma.collection.findUnique({
    where: { id },
    select: { id: true, name: true, coverFileId: true },
  });
  if (!collection) return null;

  const items = await prisma.collectionItem.findMany({
    where: { collectionId: id },
    include: {
      movie: {
        select: { id: true, code: true, title: true, isPublished: true, posterFileId: true },
      },
      series: {
        select: { id: true, code: true, title: true, isPublished: true, posterFileId: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  const movies = items.flatMap((item) => item.movie ? [item.movie] : []);
  const series = items.flatMap((item) => item.series ? [item.series] : []);
  return { collection, movies, series };
}

export async function getCollectionByName(name: string) {
  return prisma.collection.findUnique({ where: { name } });
}

export async function createCollection(name: string, coverFileId?: string | null) {
  return prisma.collection.create({ data: { name, coverFileId: coverFileId ?? null } });
}

export async function renameCollection(id: number, name: string, coverFileId?: string | null) {
  return prisma.collection.update({
    where: { id },
    data: { name, ...(coverFileId !== undefined ? { coverFileId } : {}) },
  });
}

export async function deleteCollection(id: number) {
  return prisma.$transaction(async (tx) => {
    await tx.movie.updateMany({ where: { collectionId: id }, data: { collectionId: null } });
    await tx.series.updateMany({ where: { collectionId: id }, data: { collectionId: null } });
    return tx.collection.delete({ where: { id } });
  });
}

export async function setMovieCollection(code: number, collectionId: number | null) {
  return prisma.movie.update({ where: { code }, data: { collectionId } });
}

export async function setSeriesCollection(code: number, collectionId: number | null) {
  return prisma.series.update({ where: { code }, data: { collectionId } });
}

export async function addMovieToCollection(collectionId: number, movieId: number) {
  const existing = await prisma.collectionItem.findFirst({
    where: { collectionId, movieId },
  });
  if (existing) return existing;
  return prisma.collectionItem.create({ data: { collectionId, movieId } });
}

export async function addSeriesToCollection(collectionId: number, seriesId: number) {
  const existing = await prisma.collectionItem.findFirst({
    where: { collectionId, seriesId },
  });
  if (existing) return existing;
  return prisma.collectionItem.create({ data: { collectionId, seriesId } });
}

export async function removeMovieFromCollection(collectionId: number, movieId: number) {
  return prisma.collectionItem.deleteMany({ where: { collectionId, movieId } });
}

export async function removeSeriesFromCollection(collectionId: number, seriesId: number) {
  return prisma.collectionItem.deleteMany({ where: { collectionId, seriesId } });
}

export async function getSeriesByCode(code: number) {
  return prisma.series.findUnique({ where: { code } });
}

export async function getNextSeriesCode(): Promise<number> {
  const [movieMax, seriesMax] = await Promise.all([
    prisma.movie.aggregate({ _max: { code: true } }),
    prisma.series.aggregate({ _max: { code: true } }),
  ]);
  const maxCode = Math.max(movieMax._max.code ?? 100, seriesMax._max.code ?? 100);
  return maxCode + 1;
}

export async function createSeries(input: {
  title: string;
  description?: string;
  aliases?: string[];
  posterFileId?: string | null;
}): Promise<Series> {
  return prisma.series.create({
    data: {
      code: await getNextSeriesCode(),
      title: input.title,
      description: input.description ?? '',
      aliases: input.aliases ?? [],
      posterFileId: input.posterFileId ?? null,
    },
  });
}

export async function updateSeriesById(
  id: number,
  input: { title?: string; description?: string; aliases?: string[]; posterFileId?: string | null }
) {
  return prisma.series.update({ where: { id }, data: input });
}

export async function listAdminSeries() {
  return prisma.series.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: {
      seasons: {
        orderBy: { number: 'asc' },
        include: { _count: { select: { episodes: true } } },
      },
    },
  });
}

export async function getAdminSeriesById(id: number) {
  return prisma.series.findUnique({
    where: { id },
    include: {
      seasons: {
        orderBy: { number: 'asc' },
        include: {
          episodes: { orderBy: { number: 'asc' } },
        },
      },
    },
  });
}

export async function getAdminSeriesByCode(code: number) {
  return prisma.series.findUnique({ where: { code } });
}

export async function createSeason(seriesId: number, number: number) {
  return prisma.season.create({ data: { seriesId, number } });
}

export async function updateSeasonById(id: number, number: number) {
  return prisma.season.update({ where: { id }, data: { number } });
}

export async function getAdminSeason(seriesId: number, number: number) {
  return prisma.season.findUnique({
    where: { seriesId_number: { seriesId, number } },
    include: { series: true },
  });
}

export async function getAdminSeasonById(id: number) {
  return prisma.season.findUnique({ where: { id }, include: { series: true } });
}

export async function createEpisode(input: {
  seasonId: number;
  number: number;
  title: string;
  fileId: string;
  fileType: 'video' | 'document';
  storageMessageId?: number | null;
  duration?: number | null;
}) {
  return prisma.episode.create({
    data: { ...input, storageMessageId: input.storageMessageId ?? null },
  });
}

export async function updateEpisodeById(id: number, input: { number: number; title: string }) {
  return prisma.episode.update({ where: { id }, data: input });
}

export async function getAdminEpisode(seasonId: number, number: number) {
  return prisma.episode.findUnique({
    where: { seasonId_number: { seasonId, number } },
    include: { season: { include: { series: true } } },
  });
}

export async function getAdminEpisodeById(id: number) {
  return prisma.episode.findUnique({
    where: { id },
    include: { season: { include: { series: true } } },
  });
}

export async function deleteSeries(id: number) {
  return prisma.series.delete({ where: { id } });
}

export async function deleteSeason(id: number) {
  return prisma.season.delete({ where: { id } });
}

export async function deleteEpisode(id: number) {
  return prisma.episode.delete({ where: { id } });
}

export async function listPublicCollections(
  page: number,
  pageSize: number
): Promise<PaginatedResult<Collection & { _count: { movies: number; series: number } }>> {
  const where = {
    items: {
      some: {
        OR: [
          { movie: { is: { isPublished: true } } },
          { series: { is: { isPublished: true } } },
        ],
      },
    },
  };
  const totalItems = await prisma.collection.count({ where });
  const meta = calculatePagination(totalItems, page, pageSize);
  const rows = await prisma.collection.findMany({
    where,
    orderBy: { name: 'asc' },
    skip: meta.skip,
    take: meta.pageSize,
    include: {
      items: {
        where: {
          OR: [
            { movie: { is: { isPublished: true } } },
            { series: { is: { isPublished: true } } },
          ],
        },
        select: { movieId: true, seriesId: true },
      },
    },
  });
  const items = rows.map(({ items: collectionItems, ...collection }) => ({
    ...collection,
    _count: {
      movies: collectionItems.filter((item) => item.movieId !== null).length,
      series: collectionItems.filter((item) => item.seriesId !== null).length,
    },
  }));
  return { items, meta };
}

export async function getPublicCollection(
  id: number
): Promise<Collection | null> {
  return prisma.collection.findFirst({
    where: {
      id,
      items: {
        some: {
          OR: [
            { movie: { is: { isPublished: true } } },
            { series: { is: { isPublished: true } } },
          ],
        },
      },
    },
  });
}

export async function listPublicCollectionEntries(
  collectionId: number,
  page: number,
  pageSize: number
): Promise<PaginatedResult<CollectionEntry>> {
  const [movieCount, seriesCount] = await Promise.all([
    prisma.collectionItem.count({
      where: { collectionId, movie: { is: { isPublished: true } } },
    }),
    prisma.collectionItem.count({
      where: { collectionId, series: { is: { isPublished: true } } },
    }),
  ]);
  const meta = calculatePagination(movieCount + seriesCount, page, pageSize);

  const items = await prisma.$queryRaw<CollectionEntry[]>`
    SELECT m."id", 'movie'::text AS "kind", m."code", m."title", m."addedAt" AS "createdAt", m."posterFileId"
    FROM "CollectionItem" AS ci
    JOIN "Movie" AS m ON m."id" = ci."movieId"
    WHERE ci."collectionId" = ${collectionId} AND m."isPublished" = true
    UNION ALL
    SELECT s."id", 'series'::text AS "kind", s."code", s."title", s."createdAt", s."posterFileId"
    FROM "CollectionItem" AS ci
    JOIN "Series" AS s ON s."id" = ci."seriesId"
    WHERE ci."collectionId" = ${collectionId} AND s."isPublished" = true
    ORDER BY "createdAt" DESC, "id" DESC
    LIMIT ${meta.pageSize} OFFSET ${meta.skip}
  `;

  return { items, meta };
}

export async function listPublicSeries(
  page: number,
  pageSize: number,
  collectionId?: number,
  sort: 'newest' | 'top' = 'newest'
): Promise<PaginatedResult<Series & { seasons: (Season & { _count: { episodes: number } })[] }>> {
  const where = {
    isPublished: true,
    ...(collectionId !== undefined
      ? { collectionItems: { some: { collectionId } } }
      : {}),
  };
  const totalItems = await prisma.series.count({ where });
  const meta = calculatePagination(totalItems, page, pageSize);
  const items = await prisma.series.findMany({
    where,
    orderBy: sort === 'top'
      ? [{ views: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }]
      : [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: meta.skip,
    take: meta.pageSize,
    include: {
      seasons: {
        orderBy: { number: 'asc' },
        include: { _count: { select: { episodes: true } } },
      },
    },
  });
  return { items, meta };
}

export async function getPublicSeries(
  id: number
): Promise<(
  Series & {
    seasons: Array<
      Season & {
        _count: { episodes: number };
        episodes: Array<Pick<Episode, 'id' | 'number' | 'title' | 'duration'>>;
      }
    >;
  }
) | null> {
  return prisma.series.findFirst({
    where: { id, isPublished: true },
    include: {
      seasons: {
        orderBy: { number: 'asc' },
        include: {
          _count: { select: { episodes: true } },
          episodes: {
            orderBy: { number: 'asc' },
            select: { id: true, number: true, title: true, duration: true },
          },
        },
      },
    },
  });
}

export async function getPublicSeason(
  id: number
): Promise<(Season & { series: Series }) | null> {
  return prisma.season.findFirst({
    where: { id, series: { isPublished: true } },
    include: { series: true },
  });
}

export async function listPublicEpisodes(
  seasonId: number,
  page: number,
  pageSize: number
): Promise<PaginatedResult<Episode>> {
  const season = await getPublicSeason(seasonId);
  if (!season) {
    return {
      items: [],
      meta: calculatePagination(0, page, pageSize),
    };
  }

  const totalItems = await prisma.episode.count({ where: { seasonId } });
  const meta = calculatePagination(totalItems, page, pageSize);
  const items = await prisma.episode.findMany({
    where: { seasonId },
    orderBy: { number: 'asc' },
    skip: meta.skip,
    take: meta.pageSize,
  });
  return { items, meta };
}

export async function getPublicEpisode(
  id: number
): Promise<(Episode & { season: Season & { series: Series } }) | null> {
  return prisma.episode.findFirst({
    where: { id, season: { series: { isPublished: true } } },
    include: { season: { include: { series: true } } },
  });
}
