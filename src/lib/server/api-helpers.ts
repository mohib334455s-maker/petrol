import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, type JWTPayload } from '@/lib/auth';
import { isDemoAuth } from '@/lib/demo-auth';
import { canFallbackToLocalStore } from '@/lib/runtime-flags';
import {
  requireActionPermission,
  type ActionPermission,
} from '@/lib/action-permissions';

export type ApiUser = JWTPayload & { userId: number };

export function getApiUser(request: NextRequest): ApiUser | null {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  return payload as ApiUser;
}

export function requireApiUser(request: NextRequest): ApiUser {
  const user = getApiUser(request);
  if (!user) throw new ApiError(401, 'غیرمجاز');
  return user;
}

export function requireDb() {
  if (!process.env.DATABASE_URL) {
    throw new ApiError(
      503,
      'PostgreSQL پیکربندی نشده است. DATABASE_URL برای Runtime تولید الزامی است.'
    );
  }
}

/** Reject writes when running in local-only demo mode without explicit fallback flag. */
export function rejectLocalOnlyMode() {
  if (isDemoAuth() && !process.env.DATABASE_URL && !canFallbackToLocalStore()) {
    throw new ApiError(
      503,
      'PostgreSQL پیکربندی نشده است. DATABASE_URL برای Runtime تولید الزامی است.'
    );
  }
  requireDb();
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function friendlyDbMessage(err: unknown): string | null {
  const root = err instanceof Error ? err : null;
  const cause =
    root && typeof root === 'object' && 'cause' in root
      ? (root.cause as { code?: string; detail?: string; constraint?: string })
      : null;
  if (!cause || cause.code !== '23503') return null;
  const detail = cause.detail || '';
  if (detail.includes('customer_id')) {
    return 'مشتری انتخاب‌شده در سرور ثبت نشده است. لیست مشتریان را بروزرسانی کنید یا مشتری را در ماژول مشتریان ایجاد کنید.';
  }
  if (detail.includes('supplier_id')) {
    return 'تأمین‌کننده انتخاب‌شده در سرور ثبت نشده است. لیست را بروزرسانی کنید.';
  }
  if (detail.includes('created_by')) {
    return 'کاربر جلسه در پایگاه داده یافت نشد. دوباره وارد شوید.';
  }
  return 'رکورد مرتبط در پایگاه داده یافت نشد.';
}

export function jsonError(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const dbMessage = friendlyDbMessage(err);
  const message = dbMessage || (err instanceof Error ? err.message : 'خطای سرور');
  const status =
    message.includes('غیرمجاز') || message.includes('دسترسی')
      ? 403
      : message.includes('ممنوع') || message.includes('غیرمجاز:') || message.includes('بیش از')
        ? 400
        : 500;
  return NextResponse.json({ error: message }, { status });
}

export function withApiAuth(
  request: NextRequest,
  action: ActionPermission | null,
  handler: (user: ApiUser) => Promise<NextResponse>
) {
  return (async () => {
    try {
      const user = requireApiUser(request);
      if (action) requireActionPermission(user.role, action);
      if (!isDemoAuth()) requireDb();
      else if (process.env.DATABASE_URL) {
        // Prefer DB when available even in demo
      } else {
        // Allow read-only demo without DB for some routes; write routes must requireDb
      }
      return await handler(user);
    } catch (err) {
      return jsonError(err);
    }
  })();
}
