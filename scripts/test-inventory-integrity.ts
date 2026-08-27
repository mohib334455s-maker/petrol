/**
 * Inventory + payment + contract allocation integrity (pure guards).
 */
import {
  assertContractPartyAllocation,
  assertPaymentAllocations,
  assertInvoiceAllocation,
  assertNonNegativeStock,
  assertWarehouseCapacity,
} from '../src/lib/server/business-guards';

let failed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('FAIL', msg);
    failed++;
  } else console.log('OK', msg);
}

try {
  assertContractPartyAllocation({
    contractQty: 10000,
    allocatedOtherParties: 9500,
    newPartyQty: 600,
  });
  assert(false, 'over-allocation should throw');
} catch {
  assert(true, 'contract over-allocation blocked');
}

assertContractPartyAllocation({
  contractQty: 10000,
  allocatedOtherParties: 9500,
  newPartyQty: 500,
});
assert(true, 'exact remaining party ok');

try {
  assertPaymentAllocations({
    paymentAmount: 100000,
    allocations: [{ amount: 60000 }, { amount: 50000 }],
  });
  assert(false, 'payment over-alloc should throw');
} catch {
  assert(true, 'payment over-allocation blocked');
}

try {
  assertInvoiceAllocation({
    invoiceOutstanding: 20000,
    allocateAmount: 30000,
    allowAdvance: false,
  });
  assert(false, 'invoice overpay should throw');
} catch {
  assert(true, 'invoice overpayment blocked');
}

const adv = assertInvoiceAllocation({
  invoiceOutstanding: 20000,
  allocateAmount: 30000,
  allowAdvance: true,
});
assert(adv.invoiceApplied === 20000 && adv.advance === 10000, 'excess → advance');

try {
  assertNonNegativeStock({ currentQty: 10, deltaOut: 12 });
  assert(false, 'negative stock should throw');
} catch {
  assert(true, 'negative stock blocked');
}

try {
  assertWarehouseCapacity({
    capacity: 100,
    currentPhysicalQty: 90,
    incomingQty: 20,
  });
  assert(false, 'capacity should throw');
} catch {
  assert(true, 'capacity hard block');
}

assertWarehouseCapacity({
  capacity: 100,
  currentPhysicalQty: 90,
  incomingQty: 20,
  adminOverride: true,
});
assert(true, 'admin override capacity allowed');

if (failed) process.exit(1);
console.log('\nAll inventory integrity tests passed');
