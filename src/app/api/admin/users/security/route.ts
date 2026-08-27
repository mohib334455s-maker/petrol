import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { hashPassword } from '@/lib/auth';
import { requireApiUser } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { listDemoUsers, upsertDemoUser } from '@/lib/server/demo-users';
import { appendAdminAudit, getAdminStore, mutateAdminStore } from '@/lib/admin/file-store';
import { isDemoAuth } from '@/lib/demo-auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { randomBytes } from 'crypto';

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'user.password_reset');
    const demo = listDemoUsers().map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      active: u.active,
    }));
    const store = await getAdminStore();
    return NextResponse.json({ users: demo, security: store.userSecurity });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = requireApiUser(request);
    requireActionPermission(admin.role, 'user.password_reset');
    const body = (await request.json()) as {
      action: 'reset_password' | 'force_change' | 'unlock' | 'logout_all' | 'set_temp';
      email: string;
      newPassword?: string;
      forceChange?: boolean;
    };

    const email = body.email.trim().toLowerCase();
    if (!email) throw new LocalizedApiError(400, { code: 'EMAIL_REQUIRED', messageFa: 'email الزامی است', messageEn: 'Email is required' });

    if (body.action === 'reset_password' || body.action === 'set_temp') {
      const temp = body.newPassword?.trim() || `Tmp-${randomBytes(4).toString('hex')}`;
      const forceChange = body.forceChange !== false;

      if (isDemoAuth() || !process.env.DATABASE_URL) {
        const existing = listDemoUsers().find(
          (u) => u.email.toLowerCase() === email || u.username.toLowerCase() === email
        );
        if (existing) {
          upsertDemoUser({
            id: existing.id,
            username: existing.username,
            password: temp,
            fullName: existing.fullName,
            role: existing.role,
            companyAccess: existing.companyAccess,
            active: existing.active,
          });
        }
      } else {
        const hashed = await hashPassword(temp);
        await db
          .update(users)
          .set({
            password: hashed,
            mustChangePassword: forceChange,
            failedLoginCount: 0,
            lockedUntil: null,
            updatedAt: new Date(),
          })
          .where(eq(users.email, email));
      }

      await mutateAdminStore((store) => {
        store.userSecurity[email] = {
          email,
          mustChangePassword: forceChange,
          failedLoginCount: 0,
          lockedUntil: null,
          lastLoginAt: store.userSecurity[email]?.lastLoginAt,
        };
      });

      await appendAdminAudit({
        userName: admin.email,
        action: 'user.password_reset',
        entityType: 'user',
        entityId: email,
        entityName: email,
        newValue: { forceChange, temporary: !body.newPassword },
        reason: 'Admin password reset',
      });

      return NextResponse.json({
        ok: true,
        temporaryPassword: body.newPassword ? undefined : temp,
        forceChange,
      });
    }

    if (body.action === 'force_change' || body.action === 'unlock' || body.action === 'logout_all') {
      await mutateAdminStore((store) => {
        const cur = store.userSecurity[email] ?? {
          email,
          mustChangePassword: false,
          failedLoginCount: 0,
        };
        if (body.action === 'force_change') cur.mustChangePassword = true;
        if (body.action === 'unlock') {
          cur.failedLoginCount = 0;
          cur.lockedUntil = null;
        }
        if (body.action === 'logout_all') {
          cur.sessionsRevokedAt = new Date().toISOString();
        }
        store.userSecurity[email] = cur;
      });
      await appendAdminAudit({
        userName: admin.email,
        action: `user.${body.action}`,
        entityType: 'user',
        entityId: email,
        entityName: email,
      });
      return NextResponse.json({ ok: true });
    }

    throw new LocalizedApiError(400, { code: 'INVALID_ACTION', messageFa: 'action نامعتبر', messageEn: 'Invalid action' });
  } catch (err) {
    return localizedJsonError(err);
  }
}
