export interface PaginationQuery {
  page?: string | number;
  limit?: string | number;
}

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function getPagination(query: PaginationQuery, maxLimit = 100): PaginationParams {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function formatPaginatedResult<T>(
  items: T[],
  total: number,
  params: PaginationParams
) {
  return {
    items,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
      hasNext: params.page * params.limit < total,
      hasPrev: params.page > 1,
    },
  };
}
