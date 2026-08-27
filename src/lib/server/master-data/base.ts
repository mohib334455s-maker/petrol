import type { SQL } from 'drizzle-orm';

export type ListParams = {
  page: number;
  pageSize: number;
  search: string;
  companyKey?: string;
  companyId?: number;
  isActive?: boolean;
};

export type ListResponse<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  source: 'postgres';
};

export function parseListParams(searchParams: URLSearchParams): ListParams {
  const isActiveRaw = searchParams.get('isActive');
  return {
    page: Math.max(1, Number(searchParams.get('page') || 1)),
    pageSize: Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 25))),
    search: (searchParams.get('search') || searchParams.get('q') || '').trim(),
    companyKey: searchParams.get('companyKey') || undefined,
    companyId: searchParams.get('companyId')
      ? Number(searchParams.get('companyId'))
      : undefined,
    isActive:
      isActiveRaw === 'false' ? false : isActiveRaw === 'true' ? true : undefined,
  };
}

export function matchesSearch(
  search: string,
  fields: Array<string | null | undefined>
): boolean {
  if (!search) return true;
  const q = search.toLowerCase();
  return fields.some((f) => (f || '').toLowerCase().includes(q));
}

export function paginateSlice<T>(
  items: T[],
  page: number,
  pageSize: number
): ListResponse<T> {
  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    source: 'postgres',
  };
}

export type WhereBuilder = SQL | undefined;
