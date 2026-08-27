/**
 * Company business rules (persisted). Receivable recognition drives AR SoT.
 */
'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** When customer debt (AR) is recognized. */
export type ReceivableRecognition = 'on_sale_confirmation' | 'on_sales_invoice';

type BusinessRulesState = {
  receivableRecognition: ReceivableRecognition;
  blockSaleOverCreditLimit: boolean;
  setReceivableRecognition: (v: ReceivableRecognition) => void;
  setBlockSaleOverCreditLimit: (v: boolean) => void;
};

export const useBusinessRulesStore = create<BusinessRulesState>()(
  persist(
    (set) => ({
      receivableRecognition: 'on_sales_invoice',
      blockSaleOverCreditLimit: false,
      setReceivableRecognition: (receivableRecognition) => set({ receivableRecognition }),
      setBlockSaleOverCreditLimit: (blockSaleOverCreditLimit) => set({ blockSaleOverCreditLimit }),
    }),
    { name: 'erp-business-rules-v1' }
  )
);

export function getReceivableRecognition(): ReceivableRecognition {
  if (typeof window === 'undefined') return 'on_sales_invoice';
  try {
    return useBusinessRulesStore.getState().receivableRecognition;
  } catch {
    return 'on_sales_invoice';
  }
}
