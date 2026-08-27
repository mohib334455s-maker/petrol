'use client';

import { useState } from 'react';
import { Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

const KEYS = [
  ['C', '±', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '=', 'M+'],
] as const;

function applyOp(a: number, b: number, op: string) {
  if (op === '+') return a + b;
  if (op === '−') return a - b;
  if (op === '×') return a * b;
  if (op === '÷') return b === 0 ? NaN : a / b;
  return b;
}

export function HeaderCalculator() {
  const { tx } = useI18n();
  const [open, setOpen] = useState(false);
  const [display, setDisplay] = useState('0');
  const [acc, setAcc] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [fresh, setFresh] = useState(true);
  const [memory, setMemory] = useState(0);

  const press = (key: string) => {
    if (key === 'C') {
      setDisplay('0');
      setAcc(null);
      setOp(null);
      setFresh(true);
      return;
    }
    if (key === '±') {
      setDisplay(String(Number(display) * -1));
      return;
    }
    if (key === '%') {
      setDisplay(String(Number(display) / 100));
      setFresh(true);
      return;
    }
    if (key === 'M+') {
      setMemory((m) => m + Number(display));
      return;
    }
    if ('+-−×÷'.includes(key) || key === '+' || key === '−' || key === '×' || key === '÷') {
      const n = Number(display);
      if (acc != null && op && !fresh) {
        const r = applyOp(acc, n, op);
        setAcc(r);
        setDisplay(String(r));
      } else {
        setAcc(n);
      }
      setOp(key);
      setFresh(true);
      return;
    }
    if (key === '=') {
      if (acc == null || !op) return;
      const r = applyOp(acc, Number(display), op);
      setDisplay(String(r));
      setAcc(null);
      setOp(null);
      setFresh(true);
      return;
    }
    if (key === '.' && display.includes('.')) return;
    setDisplay((d) => (fresh || d === '0' ? (key === '.' ? '0.' : key) : d + key));
    setFresh(false);
  };

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--accent)]"
        onClick={() => setOpen((v) => !v)}
        title={tx('ماشین حساب', 'Calculator')}
        aria-label={tx('ماشین حساب', 'Calculator')}
      >
        <Calculator className="h-4 w-4" />
      </Button>
      {open ? (
        <div className="absolute end-0 top-11 z-50 w-64 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
          <div className="mb-2 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>{tx('ماشین حساب', 'Calculator')}</span>
            <span>M: {memory}</span>
          </div>
          <div className="mb-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 text-end font-mono text-lg font-semibold text-[var(--text-primary)]">
            {display}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {KEYS.flat().map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => press(k)}
                className={cn(
                  'rounded-md py-2 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-secondary)]',
                  k === '=' && 'bg-[var(--accent)] text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]',
                  ['÷', '×', '−', '+', '%', '±', 'C', 'M+'].includes(k) && 'bg-[var(--accent-soft)] text-[var(--accent)]'
                )}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
