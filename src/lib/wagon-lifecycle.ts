import { normalizeWagonStatus, type WagonStatus } from '@/lib/ops-lifecycle';

/**
 * Hard transition graph for wagon lifecycle.
 * Illegal transitions must be rejected by backend before any unload/stock write.
 */
export const WAGON_TRANSITIONS: Record<WagonStatus, WagonStatus[]> = {
  planned: ['loaded', 'cancelled', 'held'],
  loaded: ['departed', 'cancelled', 'held'],
  departed: ['in_transit', 'at_border', 'delayed', 'held'],
  in_transit: ['at_border', 'customs', 'arrived', 'delayed', 'held', 'damaged'],
  at_border: ['customs', 'released', 'arrived', 'held', 'delayed', 'missing_document'],
  customs: ['released', 'held', 'missing_document'],
  released: ['arrived', 'waiting_unload'],
  arrived: ['waiting_unload', 'unloading'],
  waiting_unload: ['unloading', 'held'],
  unloading: ['unloaded'],
  unloaded: ['closed'],
  closed: [],
  delayed: ['in_transit', 'at_border', 'customs', 'arrived', 'waiting_unload', 'held'],
  damaged: ['held', 'arrived', 'waiting_unload', 'cancelled'],
  held: ['in_transit', 'at_border', 'customs', 'released', 'arrived', 'waiting_unload', 'cancelled'],
  missing_document: ['customs', 'released', 'held'],
  cancelled: [],
};

export type WagonTransitionResult =
  | { ok: true; from: WagonStatus; to: WagonStatus }
  | { ok: false; from: WagonStatus; to: WagonStatus; error: string };

export function canTransitionWagon(fromRaw: string | undefined, toRaw: string): WagonTransitionResult {
  const from = normalizeWagonStatus(fromRaw);
  const to = normalizeWagonStatus(toRaw);
  if (from === to) return { ok: true, from, to };
  const allowed = WAGON_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    return {
      ok: false,
      from,
      to,
      error: `انتقال وضعیت واگن غیرمجاز: ${from} → ${to}`,
    };
  }
  return { ok: true, from, to };
}

export function assertWagonTransition(fromRaw: string | undefined, toRaw: string) {
  const result = canTransitionWagon(fromRaw, toRaw);
  if (!result.ok) throw new Error(result.error);
  return result;
}

/** Statuses that mean unload already completed (hard block for second unload). */
export const UNLOADED_STATUSES: WagonStatus[] = ['unloaded', 'closed'];

export function isWagonAlreadyUnloaded(status?: string): boolean {
  const s = normalizeWagonStatus(status);
  return UNLOADED_STATUSES.includes(s);
}

/** Statuses from which unload may start. */
export const UNLOADABLE_STATUSES: WagonStatus[] = [
  'arrived',
  'waiting_unload',
  'unloading',
  'released',
];

export function canStartUnload(status?: string): { ok: true } | { ok: false; error: string } {
  if (isWagonAlreadyUnloaded(status)) {
    return { ok: false, error: 'واگن قبلاً تخلیه شده است؛ تخلیه مجدد ممنوع است مگر پس از Reverse.' };
  }
  const s = normalizeWagonStatus(status);
  if (!UNLOADABLE_STATUSES.includes(s) && s !== 'unloading') {
    return {
      ok: false,
      error: `تخلیه از وضعیت «${s}» مجاز نیست. ابتدا واگن باید به Arrived / Waiting for Unload برسد.`,
    };
  }
  return { ok: true };
}
