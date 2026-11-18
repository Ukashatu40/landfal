import { PaginatedResult } from '../interfaces/paginated-result.interface';

/** The one pagination envelope every list endpoint returns: `{ data, meta }`. */
export function paginate<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResult<T> {
  return {
    data,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}
