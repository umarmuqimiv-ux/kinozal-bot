import { beforeEach, describe, expect, it, vi } from 'vitest';

const { transaction, queryRaw, movieUpdate, movieFind, historyCreate, seriesUpdate } = vi.hoisted(
  () => ({
    transaction: vi.fn(),
    queryRaw: vi.fn(),
    movieUpdate: vi.fn(),
    movieFind: vi.fn(),
    historyCreate: vi.fn(),
    seriesUpdate: vi.fn(),
  })
);

vi.mock('../src/db/prisma', () => ({
  prisma: {
    $transaction: transaction,
    $queryRaw: queryRaw,
  },
}));

import { recordMovieWatch } from '../src/services/movieService';
import { recordEpisodeWatch, searchPublicCatalog } from '../src/services/catalogService';

describe('watch progress and catalog search', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('counts a movie view only when the daily view record is new', async () => {
    const tx = {
      $executeRaw: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(1),
      movie: { update: movieUpdate, findUniqueOrThrow: movieFind },
      watchHistory: { create: historyCreate },
    };
    transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) => callback(tx));
    movieUpdate.mockResolvedValue({});
    movieFind.mockResolvedValue({ id: 8, views: 3 });
    historyCreate.mockResolvedValue({});

    await recordMovieWatch(8, 77n);

    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    expect(movieUpdate).toHaveBeenCalledWith({
      where: { id: 8 },
      data: { views: { increment: 1 } },
    });
    expect(historyCreate).toHaveBeenCalledWith({ data: { userId: 77n, movieId: 8 } });
  });

  it('does not increment movie views for another play on the same day', async () => {
    const tx = {
      $executeRaw: vi.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(1),
      movie: { update: movieUpdate, findUniqueOrThrow: movieFind },
      watchHistory: { create: historyCreate },
    };
    transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) => callback(tx));
    movieFind.mockResolvedValue({ id: 8, views: 3 });

    await recordMovieWatch(8, 77n);

    expect(movieUpdate).not.toHaveBeenCalled();
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
  });

  it('counts series episode views once per day and persists episode progress', async () => {
    const tx = {
      $executeRaw: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(1),
      series: { update: seriesUpdate },
    };
    transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) => callback(tx));
    seriesUpdate.mockResolvedValue({});

    await recordEpisodeWatch(21, 4, 77n);

    expect(seriesUpdate).toHaveBeenCalledWith({
      where: { id: 4 },
      data: { views: { increment: 1 } },
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
  });

  it('normalizes apostrophes and repeated spaces for unified search', async () => {
    queryRaw.mockResolvedValue([]);

    await searchPublicCatalog("  Patrick   Jane's ");

    expect(queryRaw.mock.calls[0]?.[1]).toBe('patrick janes');
  });
});
