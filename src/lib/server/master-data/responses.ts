import { NextResponse } from 'next/server';
import type { ListResponse } from '@/lib/server/master-data/base';

export function jsonList<T>(data: ListResponse<T>) {
  return NextResponse.json(data);
}

export function jsonItem<T>(item: T, status = 200) {
  return NextResponse.json({ item, source: 'postgres' as const }, { status });
}

export function jsonCreated<T>(item: T) {
  return jsonItem(item, 201);
}

export function jsonArchived<T>(item: T) {
  return NextResponse.json({ item, archived: true, source: 'postgres' as const });
}
