import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockMovieCount, mockMovieFindMany } = vi.hoisted(() => ({
  mockMovieCount: vi.fn(),
  mockMovieFindMany: vi.fn(),
}));

vi.mock('../src/db/prisma', () => ({
  prisma: {
    movie: {
      count: mockMovieCount,
      findMany: mockMovieFindMany,
    },
  },
}));

import {
  extractUniqueGenres,
  hashGenreKey,
  searchMoviesByTitle,
} from '../src/services/movieService';

describe('searchMoviesByTitle', () => {
  beforeEach(() => {
    mockMovieCount.mockReset();
    mockMovieFindMany.mockReset();
  });

  it('performs case-insensitive partial title search with pagination', async () => {
    mockMovieCount.mockResolvedValue(12);
    mockMovieFindMany.mockResolvedValue([
      {
        id: 1,
        code: 101,
        fileId: 'file_1',
        fileType: 'video',
        title: 'Qasoskorlar: Abadiyat jangi',
        description: 'Desc',
        genre: 'Jangari, Fantastika',
        year: 2018,
        language: "O'zbekcha",
        quality: '1080p',
        views: 500,
        addedAt: new Date(),
      },
    ]);

    const res = await searchMoviesByTitle('  qasoskor  ', 2, 8);

    expect(mockMovieCount).toHaveBeenCalledWith({
      where: {
        isPublished: true,
        title: {
          contains: 'qasoskor',
          mode: 'insensitive',
        },
      },
    });
    expect(mockMovieFindMany).toHaveBeenCalledWith({
      where: {
        isPublished: true,
        title: {
          contains: 'qasoskor',
          mode: 'insensitive',
        },
      },
      orderBy: [{ views: 'desc' }, { addedAt: 'desc' }],
      skip: 8,
      take: 8,
    });
    expect(res.meta).toMatchObject({
      page: 2,
      totalItems: 12,
      totalPages: 2,
      hasPrev: true,
      hasNext: false,
    });
    expect(res.items).toHaveLength(1);
  });

  it('skips findMany when count is zero', async () => {
    mockMovieCount.mockResolvedValue(0);

    const res = await searchMoviesByTitle('nonexistent', 1, 8);
    expect(mockMovieFindMany).not.toHaveBeenCalled();
    expect(res.items).toEqual([]);
    expect(res.meta.totalItems).toBe(0);
  });
});

describe('genre extraction and hashing', () => {
  it('splits comma-separated genres, trims, and deduplicates case-insensitively', () => {
    const genres = extractUniqueGenres([
      'Jangari, Fantastika',
      'jangari, Komediya',
      '  Drama ',
    ]);
    expect(genres).toEqual(['Drama', 'Fantastika', 'Jangari', 'Komediya']);
  });

  it('produces deterministic short keys regardless of case', () => {
    expect(hashGenreKey('Jangari')).toBe(hashGenreKey('jangari'));
    expect(hashGenreKey('Jangari')).toHaveLength(10);
  });
});
