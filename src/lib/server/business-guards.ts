/** Backend-safe business validation helpers (pure — used by API + tests). */

export function assertContractPartyAllocation(input: {
  contractQty: number;
  allocatedOtherParties: number;
  newPartyQty: number;
}): void {
  const remaining = round3(input.contractQty - input.allocatedOtherParties);
  if (input.newPartyQty > remaining + 0.0005) {
    throw new Error(
      `تخصیص بیش از ظرفیت قرارداد: باقیمانده ${remaining}، درخواست ${input.newPartyQty}`
    );
  }
  if (input.newPartyQty <= 0) {
    throw new Error('مقدار پارتی باید بزرگ‌تر از صفر باشد.');
  }
}

export function assertPaymentAllocations(input: {
  paymentAmount: number;
  allocations: Array<{ amount: number }>;
}): void {
  const total = round2(input.allocations.reduce((s, a) => s + (a.amount || 0), 0));
  if (total > input.paymentAmount + 0.005) {
    throw new Error(
      `جمع تخصیص پرداخت (${total}) از مبلغ پرداخت (${input.paymentAmount}) بیشتر است.`
    );
  }
  for (const a of input.allocations) {
    if ((a.amount || 0) < 0) throw new Error('مبلغ تخصیص منفی مجاز نیست.');
  }
}

export function assertInvoiceAllocation(input: {
  invoiceOutstanding: number;
  allocateAmount: number;
  allowAdvance?: boolean;
}): { invoiceApplied: number; advance: number } {
  if (input.allocateAmount < 0) throw new Error('مبلغ تخصیص منفی مجاز نیست.');
  if (input.allocateAmount <= input.invoiceOutstanding + 0.005) {
    return { invoiceApplied: round2(input.allocateAmount), advance: 0 };
  }
  if (!input.allowAdvance) {
    throw new Error(
      `پرداخت بیش از مانده بل ممنوع است. مانده: ${input.invoiceOutstanding}، تخصیص: ${input.allocateAmount}`
    );
  }
  return {
    invoiceApplied: round2(input.invoiceOutstanding),
    advance: round2(input.allocateAmount - input.invoiceOutstanding),
  };
}

export function assertNonNegativeStock(input: {
  currentQty: number;
  deltaOut: number;
  context?: string;
}): void {
  const next = round3(input.currentQty - input.deltaOut);
  if (next < -0.0005) {
    throw new Error(
      `موجودی منفی ممنوع${input.context ? ` (${input.context})` : ''}: فعلی ${input.currentQty}، خروج ${input.deltaOut}`
    );
  }
}

export function assertWarehouseCapacity(input: {
  capacity: number | null | undefined;
  currentPhysicalQty: number;
  incomingQty: number;
  adminOverride?: boolean;
}): void {
  if (input.capacity == null || Number(input.capacity) <= 0) return;
  const next = round3(input.currentPhysicalQty + input.incomingQty);
  if (next > Number(input.capacity) + 0.0005 && !input.adminOverride) {
    throw new Error(
      `ظرفیت انبار پر است: ظرفیت ${input.capacity}، موجودی ${input.currentPhysicalQty}، ورود ${input.incomingQty}`
    );
  }
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
function round3(n: number) {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}
