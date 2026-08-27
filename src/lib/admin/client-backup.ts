/** Collect client ops snapshot for server-side backup storage. */
export function collectClientBackupPayload() {
  if (typeof window === 'undefined') return {};
  const keys = Object.keys(localStorage).filter(
    (k) =>
      k.startsWith('erp-') ||
      k.startsWith('turkman-') ||
      k.includes('ops') ||
      k.includes('auth')
  );
  const bag: Record<string, unknown> = {};
  for (const k of keys) {
    try {
      bag[k] = JSON.parse(localStorage.getItem(k) ?? 'null');
    } catch {
      bag[k] = localStorage.getItem(k);
    }
  }

  const ops = (bag['erp-ops-v2'] ?? {}) as Record<string, unknown>;
  const state = (ops.state ?? ops) as Record<string, unknown>;

  return {
    version: 1,
    capturedAt: new Date().toISOString(),
    localStorageKeys: keys,
    bag,
    state: {
      customers: state.customers ?? [],
      suppliers: state.suppliers ?? [],
      contracts: state.contracts ?? [],
      transactions: state.transactions ?? state.businessTransactions ?? [],
      stockLots: state.stockLots ?? state.lots ?? [],
      warehouses: state.warehouses ?? [],
      parties: state.parties ?? [],
      sales: state.sales ?? [],
    },
  };
}

export function applyClientBackupPayload(payload: unknown) {
  if (typeof window === 'undefined' || !payload || typeof payload !== 'object') return;
  const p = payload as { bag?: Record<string, unknown> };
  if (!p.bag) return;
  for (const [k, v] of Object.entries(p.bag)) {
    try {
      localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    } catch {
      /* ignore quota */
    }
  }
}
