'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEFAULT_APPROVAL_RULES,
  DEFAULT_MODULE_SETTINGS,
  type ApprovalRule,
  type ModuleSettingsBundle,
} from '@/lib/settings/module-config';

type ModuleConfigState = {
  modules: ModuleSettingsBundle;
  approvalRules: ApprovalRule[];
  setModules: (patch: Partial<ModuleSettingsBundle>) => void;
  setModuleSlice: <K extends keyof ModuleSettingsBundle>(
    key: K,
    value: Partial<ModuleSettingsBundle[K]>
  ) => void;
  setApprovalRules: (rules: ApprovalRule[]) => void;
  resetAll: () => void;
};

export const useModuleConfigStore = create<ModuleConfigState>()(
  persist(
    (set, get) => ({
      modules: structuredClone(DEFAULT_MODULE_SETTINGS),
      approvalRules: structuredClone(DEFAULT_APPROVAL_RULES),
      setModules: (patch) => set({ modules: { ...get().modules, ...patch } }),
      setModuleSlice: (key, value) =>
        set({
          modules: {
            ...get().modules,
            [key]: { ...get().modules[key], ...value },
          },
        }),
      setApprovalRules: (approvalRules) => set({ approvalRules }),
      resetAll: () =>
        set({
          modules: structuredClone(DEFAULT_MODULE_SETTINGS),
          approvalRules: structuredClone(DEFAULT_APPROVAL_RULES),
        }),
    }),
    { name: 'erp-module-config-v1' }
  )
);
