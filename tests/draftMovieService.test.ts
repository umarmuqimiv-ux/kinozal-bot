import { beforeEach, describe, expect, it, vi } from 'vitest';

const { movieAggregate, movieCreate, seriesAggregate } = vi.hoisted(() => ({
  movieAggregate: vi.fn(),
  movieCreate: vi.fn(),
  seriesAggregate: vi.fn(),
}));

vi.mock('../src/db/prisma', () => ({
  prisma: {
    movie: {
      aggregate: movieAggregate,
      create: movieCreate,
    },
    series: {
      aggregate: seriesAggregate,
    },
  },
}));

import { createDraftMovieFromBot } from '../src/services/movieService';

describe('createDraftMovieFromBot', () => {
  beforeEach(() => {
    movieAggregate.mockReset().mockResolvedValue({ _max: { code: 100 } });
    seriesAggregate.mockReset().mockResolvedValue({ _max: { code: 100 } });
    movieCreate.mockReset().mockResolvedValue({
      id: 8,
      code: 101,
      title: 'Uploaded film',
      isPublished: false,
    });
  });

  it('persists the Telegram file ID and metadata as an unpublished draft', async () => {
    await createDraftMovieFromBot({
      fileId: 'telegram-file-id',
      fileType: 'video',
      title: 'Uploaded film',
      durationSec: 7200,
      fileSize: 2147483648,
    });

    expect(movieCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        code: 101,
        fileId: 'telegram-file-id',
        fileType: 'video',
        storageMessageId: null,
        title: 'Uploaded film',
        duration: 120,
        fileSize: 2147483648n,
        isPublished: false,
        isFeatured: false,
      }),
    });
  });
});
