'use client';

import { useMemo, useState } from 'react';
import { Columns3, GripVertical, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/store';
import {
  getModuleColumns,
  useSettingsPrefsStore,
  type ColumnPref,
} from '@/lib/settings/prefs-store';
import { cn } from '@/lib/utils';

export function ColumnConfigurator({
  module,
  defaults,
  onApply,
}: {
  module: string;
  defaults: ColumnPref[];
  onApply?: (cols: ColumnPref[]) => void;
}) {
  const { tx } = useI18n();
  const setColumns = useSettingsPrefsStore((s) => s.setColumns);
  const resetColumns = useSettingsPrefsStore((s) => s.resetColumns);
  const [open, setOpen] = useState(false);
  const initial = useMemo(() => getModuleColumns(module, defaults), [module, defaults]);
  const [cols, setCols] = useState<ColumnPref[]>(initial);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const apply = () => {
    setColumns(module, cols);
    onApply?.(cols);
    setOpen(false);
  };

  const reset = () => {
    setCols(defaults);
    resetColumns(module, defaults);
    onApply?.(defaults);
  };

  return (
    <div className="relative">
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen((v) => !v)}>
        <Columns3 className="me-1 h-3.5 w-3.5" />
        {tx('ستون‌ها', 'Columns')}
      </Button>
      {open ? (
        <div className="absolute end-0 top-10 z-40 w-72 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3 shadow-none">
          <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
            {tx('نمایش / ترتیب', 'Show / reorder')}
          </p>
          <ul className="max-h-64 space-y-1 overflow-auto">
            {cols.map((c, idx) => (
              <li
                key={c.key}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx == null || dragIdx === idx) return;
                  const next = [...cols];
                  const [item] = next.splice(dragIdx, 1);
                  next.splice(idx, 0, item);
                  setCols(next);
                  setDragIdx(null);
                }}
                className={cn(
                  'flex items-center gap-2 rounded-lg border border-[var(--border)] px-2 py-1.5 text-sm'
                )}
              >
                <GripVertical className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  type="checkbox"
                  checked={c.visible}
                  onChange={(e) => {
                    const next = [...cols];
                    next[idx] = { ...c, visible: e.target.checked };
                    setCols(next);
                  }}
                />
                <span className="flex-1 truncate">{c.label}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={apply}>
              {tx('اعمال', 'Apply')}
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              <RotateCcw className="me-1 h-3 w-3" />
              {tx('پیش‌فرض', 'Default')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
