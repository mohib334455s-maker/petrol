'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ColumnPref = {
  key: string;
  label: string;
  visible: boolean;
  width?: number;
};

export type SavedView = {
  id: string;
  name: string;
  module: string;
  columns: ColumnPref[];
  sortKey?: string;
  sortDir?: 'asc' | 'desc';
  filters?: Record<string, string>;
  pageSize?: number;
  shared: boolean;
  createdBy: string;
  createdAt: string;
};

type PrefsState = {
  columnsByModule: Record<string, ColumnPref[]>;
  views: SavedView[];
  previewRole: string | null;
  setColumns: (module: string, cols: ColumnPref[]) => void;
  resetColumns: (module: string, defaults: ColumnPref[]) => void;
  saveView: (view: Omit<SavedView, 'id' | 'createdAt'> & { id?: string }) => void;
  deleteView: (id: string) => void;
  setPreviewRole: (role: string | null) => void;
};

export const useSettingsPrefsStore = create<PrefsState>()(
  persist(
    (set, get) => ({
      columnsByModule: {},
      views: [],
      previewRole: null,
      setColumns: (module, cols) =>
        set({ columnsByModule: { ...get().columnsByModule, [module]: cols } }),
      resetColumns: (module, defaults) =>
        set({ columnsByModule: { ...get().columnsByModule, [module]: defaults } }),
      saveView: (view) => {
        const id = view.id ?? `view_${Date.now()}`;
        const row: SavedView = {
          ...view,
          id,
          createdAt: new Date().toISOString(),
        };
        const rest = get().views.filter((v) => v.id !== id);
        set({ views: [row, ...rest] });
      },
      deleteView: (id) => set({ views: get().views.filter((v) => v.id !== id) }),
      setPreviewRole: (previewRole) => set({ previewRole }),
    }),
    { name: 'erp-settings-prefs-v1' }
  )
);

export function getModuleColumns(module: string, defaults: ColumnPref[]): ColumnPref[] {
  const saved = useSettingsPrefsStore.getState().columnsByModule[module];
  if (!saved?.length) return defaults;
  // merge: keep saved order/visibility, add new defaults at end
  const map = new Map(saved.map((c) => [c.key, c]));
  const merged = saved.filter((c) => defaults.some((d) => d.key === c.key));
  for (const d of defaults) {
    if (!map.has(d.key)) merged.push(d);
  }
  return merged;
}
