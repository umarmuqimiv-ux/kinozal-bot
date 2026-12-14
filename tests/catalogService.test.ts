import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  collectionCount,
  collectionFindMany,
  collectionDelete,
  movieUpdateMany,
  seriesUpdateMany,
  transaction,
  episodeFindFirst,
} = vi.hoisted(() => ({
  collectionCount: vi.fn(),
  collectionFindMany: vi.fn(),
  collectionDelete: vi.fn(),
  movieUpdateMany: vi.fn(),
  seriesUpdateMany: vi.fn(),
  transaction: vi.fn(),
  episodeFindFirst: vi.fn(),
}));

vi.mock('../src/db/prisma', () => ({
  prisma: {
    collection: {
      count: collectionCount,
      findMany: collectionFindMany,
      delete: collectionDelete,
    },
    movie: { updateMany: movieUpdateMany },
    series: { updateMany: seriesUpdateMany },
    episode: {
      findFirst: episodeFindFirst,
    },
    $transaction: transaction,
  },
}));

import {
  deleteCollection,
  getPublicEpisode,
  listPublicCollections,
} from '../src/services/catalogService';

describe('public catalog access', () => {
  beforeEach(() => {
    collectionCount.mockReset();
    collectionFindMany.mockReset();
    collectionDelete.mockReset();
    movieUpdateMany.mockReset();
    seriesUpdateMany.mockReset();
    transaction.mockReset();
    episodeFindFirst.mockReset();
  });

  it('only lists collections containing published movies or series', async () => {
    collectionCount.mockResolvedValue(13);
    collectionFindMany.mockResolvedValue([]);

    await listPublicCollections(2, 10);

    const publicContentFilter = {
      OR: [
        { movies: { some: { isPublished: true } } },
        { series: { some: { isPublished: true } } },
      ],
    };
    expect(collectionCount).toHaveBeenCalledWith({ where: publicContentFilter });
    expect(collectionFindMany).toHaveBeenCalledWith({
      where: publicContentFilter,
      orderBy: { name: 'asc' },
      skip: 10,
      take: 10,
      include: {
        _count: {
          select: {
            movies: { where: { isPublished: true } },
            series: { where: { isPublished: true } },
          },
        },
      },
    });
  });

  it('does not deliver episodes belonging to an unpublished series', async () => {
    episodeFindFirst.mockResolvedValue(null);

    await expect(getPublicEpisode(42)).resolves.toBeNull();
    expect(episodeFindFirst).toHaveBeenCalledWith({
      where: { id: 42, season: { series: { isPublished: true } } },
      include: { season: { include: { series: true } } },
    });
  });

  it('deletes a collection after detaching, not deleting, its content', async () => {
    const tx = {
      movie: { updateMany: movieUpdateMany },
      series: { updateMany: seriesUpdateMany },
      collection: { delete: collectionDelete },
    };
    transaction.mockImplementation(async (callback: (value: typeof tx) => unknown) =>
      callback(tx)
    );
    collectionDelete.mockResolvedValue({ id: 7 });

    await deleteCollection(7);

    expect(movieUpdateMany).toHaveBeenCalledWith({
      where: { collectionId: 7 },
      data: { collectionId: null },
    });
    expect(seriesUpdateMany).toHaveBeenCalledWith({
      where: { collectionId: 7 },
      data: { collectionId: null },
    });
    expect(collectionDelete).toHaveBeenCalledWith({ where: { id: 7 } });
  });
});
