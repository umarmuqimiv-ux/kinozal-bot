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
}

export async function listCollections() {
  return prisma.collection.findMany({ orderBy: { name: 'asc' } });
}

export async function listAdminCollections() {
  return prisma.collection.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { movies: true, series: true } } },
  });
}

export async function getAdminCollectionContents(id: number) {
  const collection = await prisma.collection.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!collection) return null;

  const [movies, series] = await Promise.all([
    prisma.movie.findMany({
      where: { collectionId: id },
      select: { id: true, code: true, title: true, isPublished: true },
      orderBy: { addedAt: 'desc' },
    }),
    prisma.series.findMany({
      where: { collectionId: id },
      select: { id: true, code: true, title: true, isPublished: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  return { collection, movies, series };
}

export async function getCollectionByName(name: string) {
  return prisma.collection.findUnique({ where: { name } });
}

export async function createCollection(name: string) {
  return prisma.collection.create({ data: { name } });
}

export async function renameCollection(id: number, name: string) {
  return prisma.collection.update({ where: { id }, data: { name } });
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
  posterFileId?: string | null;
}): Promise<Series> {
  return prisma.series.create({
    data: {
      code: await getNextSeriesCode(),
      title: input.title,
      posterFileId: input.posterFileId ?? null,
    },
  });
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
  fileId: string;
  fileType: 'video' | 'document';
  storageMessageId?: number | null;
  duration?: number | null;
}) {
  return prisma.episode.create({
    data: { ...input, storageMessageId: input.storageMessageId ?? null },
  });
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
    OR: [
      { movies: { some: { isPublished: true } } },
      { series: { some: { isPublished: true } } },
    ],
  };
  const totalItems = await prisma.collection.count({ where });
  const meta = calculatePagination(totalItems, page, pageSize);
  const items = await prisma.collection.findMany({
    where,
    orderBy: { name: 'asc' },
    skip: meta.skip,
    take: meta.pageSize,
    include: {
      _count: {
        select: {
          movies: { where: { isPublished: true } },
          series: { where: { isPublished: true } },
        },
      },
    },
  });
  return { items, meta };
}

export async function getPublicCollection(
  id: number
): Promise<Collection | null> {
  return prisma.collection.findFirst({
    where: {
      id,
      OR: [
        { movies: { some: { isPublished: true } } },
        { series: { some: { isPublished: true } } },
      ],
    },
  });
}

export async function listPublicCollectionEntries(
  collectionId: number,
  page: number,
  pageSize: number
): Promise<PaginatedResult<CollectionEntry>> {
  const [movieCount, seriesCount] = await Promise.all([
    prisma.movie.count({ where: { collectionId, isPublished: true } }),
    prisma.series.count({ where: { collectionId, isPublished: true } }),
  ]);
  const meta = calculatePagination(movieCount + seriesCount, page, pageSize);

  const items = await prisma.$queryRaw<CollectionEntry[]>`
    SELECT "id", 'movie'::text AS "kind", "code", "title", "addedAt" AS "createdAt"
    FROM "Movie"
    WHERE "collectionId" = ${collectionId} AND "isPublished" = true
    UNION ALL
    SELECT "id", 'series'::text AS "kind", "code", "title", "createdAt"
    FROM "Series"
    WHERE "collectionId" = ${collectionId} AND "isPublished" = true
    ORDER BY "createdAt" DESC, "id" DESC
    LIMIT ${meta.pageSize} OFFSET ${meta.skip}
  `;

  return { items, meta };
}

export async function listPublicSeries(
  page: number,
  pageSize: number,
  collectionId?: number
): Promise<PaginatedResult<Series>> {
  const where = {
    isPublished: true,
    ...(collectionId !== undefined ? { collectionId } : {}),
  };
  const totalItems = await prisma.series.count({ where });
  const meta = calculatePagination(totalItems, page, pageSize);
  const items = await prisma.series.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: meta.skip,
    take: meta.pageSize,
  });
  return { items, meta };
}

export async function getPublicSeries(
  id: number
): Promise<(Series & { seasons: (Season & { _count: { episodes: number } })[] }) | null> {
  return prisma.series.findFirst({
    where: { id, isPublished: true },
    include: {
      seasons: {
        orderBy: { number: 'asc' },
        include: { _count: { select: { episodes: true } } },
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
