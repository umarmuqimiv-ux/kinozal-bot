export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  skip: number;
}

export function calculatePagination(
  totalItems: number,
  requestedPage: number,
  pageSize: number
): PaginationMeta {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const safeTotal = Math.max(0, Math.floor(totalItems));
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), totalPages);

  return {
    page,
    pageSize: safePageSize,
    totalItems: safeTotal,
    totalPages,
    hasPrev: page > 1,
    hasNext: page < totalPages,
    skip: (page - 1) * safePageSize,
  };
}

export function paginateArray<T>(
  items: readonly T[],
  requestedPage: number,
  pageSize: number
): { items: T[]; meta: PaginationMeta } {
  const meta = calculatePagination(items.length, requestedPage, pageSize);
  const sliced = items.slice(meta.skip, meta.skip + meta.pageSize);
  return { items: sliced, meta };
}
