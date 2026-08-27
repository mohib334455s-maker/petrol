/**
 * Lightweight undo/redo for non-financial draft/master/settings changes.
 * Posted financial ops must use Reverse Transaction — never this stack.
 */

export type UndoEntry = {
  id: string;
  label: string;
  module: string;
  undo: () => void | Promise<void>;
  redo: () => void | Promise<void>;
  at: string;
};

const MAX = 40;
let undoStack: UndoEntry[] = [];
let redoStack: UndoEntry[] = [];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

export function subscribeUndo(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function pushUndo(entry: Omit<UndoEntry, 'id' | 'at'>) {
  undoStack.push({
    ...entry,
    id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
  });
  if (undoStack.length > MAX) undoStack.shift();
  redoStack = [];
  notify();
}

export async function undoLast() {
  const entry = undoStack.pop();
  if (!entry) return null;
  await entry.undo();
  redoStack.push(entry);
  notify();
  return entry;
}

export async function redoLast() {
  const entry = redoStack.pop();
  if (!entry) return null;
  await entry.redo();
  undoStack.push(entry);
  notify();
  return entry;
}

export function undoState() {
  return {
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    nextUndo: undoStack[undoStack.length - 1]?.label ?? null,
    nextRedo: redoStack[redoStack.length - 1]?.label ?? null,
  };
}

/** Explicit guard for UI copy. */
export function financialOpsUseReverseNotUndo() {
  return true;
}
