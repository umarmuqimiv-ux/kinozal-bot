import { describe, expect, it } from 'vitest';
import { calculatePagination, paginateArray } from '../src/services/pagination';

describe('calculatePagination', () => {
  it('computes pagination metadata for first, middle, and last pages', () => {
    const first = calculatePagination(25, 1, 8);
    expect(first).toEqual({
      page: 1,
      pageSize: 8,
      totalItems: 25,
      totalPages: 4,
      hasPrev: false,
      hasNext: true,
      skip: 0,
    });

    const middle = calculatePagination(25, 2, 8);
    expect(middle).toEqual({
      page: 2,
      pageSize: 8,
      totalItems: 25,
      totalPages: 4,
      hasPrev: true,
      hasNext: true,
      skip: 8,
    });

    const last = calculatePagination(25, 4, 8);
    expect(last).toEqual({
      page: 4,
      pageSize: 8,
      totalItems: 25,
      totalPages: 4,
      hasPrev: true,
      hasNext: false,
      skip: 24,
    });
  });

  it('clamps requested page below 1 and above totalPages', () => {
    expect(calculatePagination(10, 0, 5).page).toBe(1);
    expect(calculatePagination(10, -3, 5).page).toBe(1);
    expect(calculatePagination(10, 99, 5).page).toBe(2);
  });

  it('handles zero items gracefully', () => {
    const meta = calculatePagination(0, 1, 8);
    expect(meta.totalPages).toBe(1);
    expect(meta.page).toBe(1);
    expect(meta.hasPrev).toBe(false);
    expect(meta.hasNext).toBe(false);
    expect(meta.skip).toBe(0);
  });
});

describe('paginateArray', () => {
  it('slices items according to page and pageSize', () => {
    const data = [1, 2, 3, 4, 5, 6, 7];
    const page1 = paginateArray(data, 1, 3);
    expect(page1.items).toEqual([1, 2, 3]);
    expect(page1.meta.hasNext).toBe(true);

    const page3 = paginateArray(data, 3, 3);
    expect(page3.items).toEqual([7]);
    expect(page3.meta.hasPrev).toBe(true);
    expect(page3.meta.hasNext).toBe(false);
  });
});
