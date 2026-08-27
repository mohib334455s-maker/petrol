import type { CompanyKey } from '@/lib/demo-data';
import { companyIdForKey } from '@/lib/api/transactions-client';
import { asCompanyAccess, type CompanyAccess } from '@/lib/company-access';
import { ApiError, type ApiUser } from '@/lib/server/api-helpers';

export type CompanyScope = {
  companyKey: CompanyKey;
  companyId: number;
};

export function userCompanyAccess(user: ApiUser): CompanyAccess {
  return asCompanyAccess(user.companyAccess);
}

export function canAccessCompany(user: ApiUser, companyKey: string): boolean {
  const access = userCompanyAccess(user);
  if (access === 'both') return true;
  return access === companyKey;
}

/** Resolve and enforce company scope for API reads/writes. */
export function resolveCompanyScope(
  user: ApiUser,
  requestedKey?: string
): CompanyScope {
  const access = userCompanyAccess(user);
  let companyKey: CompanyKey;

  if (requestedKey === 'arya' || requestedKey === 'turkmen') {
    if (!canAccessCompany(user, requestedKey)) {
      throw new ApiError(403, 'دسترسی به این شرکت مجاز نیست');
    }
    companyKey = requestedKey;
  } else if (access === 'both') {
    throw new ApiError(400, 'companyKey الزامی است');
  } else {
    companyKey = access;
  }

  return { companyKey, companyId: companyIdForKey(companyKey) };
}

/** Verify record belongs to user's allowed company. */
export function assertRecordCompanyAccess(
  user: ApiUser,
  recordCompanyId: number,
  recordCompanyKey?: string
) {
  const access = userCompanyAccess(user);
  if (access === 'both') return;

  const allowedId = companyIdForKey(access);
  if (recordCompanyId !== allowedId) {
    throw new ApiError(403, 'دسترسی به این رکورد مجاز نیست');
  }
  if (recordCompanyKey && recordCompanyKey !== access) {
    throw new ApiError(403, 'دسترسی به این رکورد مجاز نیست');
  }
}
