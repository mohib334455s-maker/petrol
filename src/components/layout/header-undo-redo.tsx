'use client';

import { useEffect, useState } from 'react';
import { Redo2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  redoLast,
  subscribeUndo,
  undoLast,
  undoState,
} from '@/lib/admin/undo-stack';
import { useI18n } from '@/lib/i18n/store';

/** Non-financial undo/redo only — never for posted payments/invoices. */
export function HeaderUndoRedo() {
  const { tx } = useI18n();
  const [state, setState] = useState(undoState());

  useEffect(() => subscribeUndo(() => setState(undoState())), []);

  if (!state.canUndo && !state.canRedo) return null;

  return (
    <div className="hidden items-center gap-1 sm:flex" title={tx('فقط تغییرات غیرمالی', 'Non-financial only')}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
        disabled={!state.canUndo}
        onClick={() => undoLast()}
        title={state.nextUndo ?? tx('واگرد', 'Undo')}
        aria-label={state.nextUndo ?? tx('واگرد', 'Undo')}
      >
        <Undo2 className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
        disabled={!state.canRedo}
        onClick={() => redoLast()}
        title={state.nextRedo ?? tx('ازنو', 'Redo')}
        aria-label={state.nextRedo ?? tx('ازنو', 'Redo')}
      >
        <Redo2 className="h-4 w-4" />
      </Button>
    </div>
  );
}
