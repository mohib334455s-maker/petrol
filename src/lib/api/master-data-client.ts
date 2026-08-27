import type { CompanyKey } from '@/lib/demo-data';

export type ApiResult<T> =
  | { ok: true; data: T; offline?: false }
  | { ok: false; error: string; offline?: boolean };

export type ListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  companyKey?: CompanyKey | string;
  isActive?: boolean;
};

type ListPayload<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  source: string;
};

async function apiFetch<T>(
  path: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, { credentials: 'include', ...init });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = (data as { error?: string }).error || `HTTP ${res.status}`;
      return {
        ok: false,
        error,
        offline: res.status === 503 || error.includes('PostgreSQL'),
      };
    }
    return { ok: true, data: data as T };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'Network error',
      offline: true,
    };
  }
}

function qs(params: ListQuery) {
  const sp = new URLSearchParams();
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  if (params.search) sp.set('search', params.search);
  if (params.companyKey) sp.set('companyKey', params.companyKey);
  if (params.isActive != null) sp.set('isActive', String(params.isActive));
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export async function fetchCustomers(params: ListQuery = {}) {
  return apiFetch<ListPayload<Record<string, unknown>>>(
    `/api/customers${qs(params)}`
  );
}

export async function fetchCustomer(id: number) {
  return apiFetch<{ item: Record<string, unknown> }>(`/api/customers/${id}`);
}

export async function createCustomer(body: Record<string, unknown>) {
  return apiFetch<{ item: Record<string, unknown> }>('/api/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updateCustomer(id: number, body: Record<string, unknown>) {
  return apiFetch<{ item: Record<string, unknown> }>(`/api/customers/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function archiveCustomer(id: number) {
  return apiFetch<{ item: Record<string, unknown> }>(`/api/customers/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchSuppliers(params: ListQuery = {}) {
  return apiFetch<ListPayload<Record<string, unknown>>>(
    `/api/suppliers${qs(params)}`
  );
}

export async function createSupplier(body: Record<string, unknown>) {
  return apiFetch<{ item: Record<string, unknown> }>('/api/suppliers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updateSupplier(id: number, body: Record<string, unknown>) {
  return apiFetch<{ item: Record<string, unknown> }>(`/api/suppliers/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function archiveSupplier(id: number) {
  return apiFetch<{ item: Record<string, unknown> }>(`/api/suppliers/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchProducts(params: ListQuery = {}) {
  return apiFetch<ListPayload<Record<string, unknown>>>(
    `/api/products${qs(params)}`
  );
}

export async function createProduct(body: Record<string, unknown>) {
  return apiFetch<{ item: Record<string, unknown> }>('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function fetchWarehouses(params: ListQuery = {}) {
  return apiFetch<ListPayload<Record<string, unknown>>>(
    `/api/warehouses${qs(params)}`
  );
}

export async function createWarehouse(body: Record<string, unknown>) {
  return apiFetch<{ item: Record<string, unknown> }>('/api/warehouses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function fetchBanks(params: ListQuery = {}) {
  return apiFetch<ListPayload<Record<string, unknown>>>(
    `/api/banks${qs(params)}`
  );
}

export async function fetchExchangeHouses(params: ListQuery = {}) {
  return apiFetch<ListPayload<Record<string, unknown>>>(
    `/api/exchange-houses${qs(params)}`
  );
}

export async function fetchCompanies(params: ListQuery = {}) {
  return apiFetch<ListPayload<Record<string, unknown>>>(
    `/api/companies${qs(params)}`
  );
}

/** Hydrate all Phase A master data slices from API into ops-store cache. */
export async function hydrateMasterData(companyKey: CompanyKey) {
  const [customers, suppliers, products, warehouses, banks, exchangeHouses] =
    await Promise.all([
      fetchCustomers({ companyKey, pageSize: 100 }),
      fetchSuppliers({ companyKey, pageSize: 100 }),
      fetchProducts({ pageSize: 100 }),
      fetchWarehouses({ companyKey, pageSize: 100 }),
      fetchBanks({ companyKey, pageSize: 100 }),
      fetchExchangeHouses({ pageSize: 100 }),
    ]);

  return {
    customers: customers.ok ? customers.data.items : [],
    suppliers: suppliers.ok ? suppliers.data.items : [],
    products: products.ok ? products.data.items : [],
    warehouses: warehouses.ok ? warehouses.data.items : [],
    banks: banks.ok ? banks.data.items : [],
    exchangeHouses: exchangeHouses.ok ? exchangeHouses.data.items : [],
    offline:
      !customers.ok ||
      !suppliers.ok ||
      !products.ok ||
      !warehouses.ok ||
      !banks.ok ||
      !exchangeHouses.ok,
  };
}
