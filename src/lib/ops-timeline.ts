import type { ActivityNote } from '@/lib/activity-store';
import type { WagonEntity } from '@/lib/wagons';
import { wagonStatusLabel } from '@/lib/ops-lifecycle';

export type TimelineItem = {
  id: string;
  at: string;
  titleFa: string;
  titleEn: string;
  href?: string;
};

/** Build chronological timeline for a contract from wagons + activity. */
export function buildContractTimeline(input: {
  contractNumber: string;
  contractId: number;
  wagons: WagonEntity[];
  activity: ActivityNote[];
  locale?: 'fa' | 'en';
}): TimelineItem[] {
  const items: TimelineItem[] = [];
  const locale = input.locale || 'fa';

  for (const w of input.wagons.filter((x) => x.contractId === input.contractId)) {
    for (const ev of w.timeline) {
      items.push({
        id: `w-${w.id}-${ev.id}`,
        at: ev.at,
        titleFa: `واگن ${w.wagonNumber}: ${wagonStatusLabel(ev.status, 'fa')}${ev.note ? ` — ${ev.note}` : ''}`,
        titleEn: `Wagon ${w.wagonNumber}: ${wagonStatusLabel(ev.status, 'en')}${ev.note ? ` — ${ev.note}` : ''}`,
        href: `/dashboard/wagons/${w.id}`,
      });
    }
  }

  for (const a of input.activity) {
    if (
      a.entityName?.includes(input.contractNumber) ||
      a.detailsFa?.includes(input.contractNumber)
    ) {
      items.push({
        id: `a-${a.id}`,
        at: a.createdAt.slice(0, 10),
        titleFa: `${a.moduleFa}: ${a.entityName}${a.detailsFa ? ` — ${a.detailsFa}` : ''}`,
        titleEn: `${a.moduleEn}: ${a.entityName}${a.detailsEn ? ` — ${a.detailsEn}` : ''}`,
      });
    }
  }

  return items.sort((a, b) => b.at.localeCompare(a.at));
}

export function buildPartyTimeline(input: {
  partyId: number;
  partyNumber: string;
  wagons: WagonEntity[];
  activity: ActivityNote[];
}): TimelineItem[] {
  return buildContractTimeline({
    contractNumber: input.partyNumber,
    contractId: 0,
    wagons: input.wagons.filter((w) => w.partyId === input.partyId),
    activity: input.activity.filter(
      (a) =>
        a.entityName?.includes(input.partyNumber) ||
        a.detailsFa?.includes(input.partyNumber)
    ),
  }).map((t) => ({
    ...t,
    // keep
  }));
}

export function progressPct(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((part / total) * 1000) / 10);
}
