import { NextResponse } from 'next/server';
import {
  listDemoUsers,
  setDemoUsers,
  type DemoLoginUser,
} from '@/lib/server/demo-users';

export async function GET() {
  const users = listDemoUsers().map((u) => ({
    ...u,
    password: u.password ? '••••••' : '',
  }));
  return NextResponse.json({ users });
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      users?: DemoLoginUser[];
      user?: Omit<DemoLoginUser, 'id' | 'createdAt' | 'updatedAt'> & { id?: number };
    };

    if (Array.isArray(body.users)) {
      setDemoUsers(body.users);
      return NextResponse.json({ ok: true, count: body.users.length });
    }

    if (body.user) {
      const { upsertDemoUser } = await import('@/lib/server/demo-users');
      const saved = upsertDemoUser(body.user);
      return NextResponse.json({ ok: true, user: { ...saved, password: '••••••' } });
    }

    return NextResponse.json({ code: 'INVALID_PAYLOAD', messageFa: 'داده ورودی نامعتبر است', messageEn: 'Invalid payload', error: 'Invalid payload' }, { status: 400 });
  } catch {
    return NextResponse.json({ code: 'REQUEST_FAILED', messageFa: 'درخواست ناموفق بود', messageEn: 'Request failed', error: 'Failed' }, { status: 500 });
  }
}
