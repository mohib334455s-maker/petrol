/**
 * CMR / shipment uniqueness rules (pure).
 */
let failed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('FAIL', msg);
    failed++;
  } else console.log('OK', msg);
}

function assertCmrRequiresContract(input: {
  cmrNumber: string;
  contractId?: number;
  supplierId?: number;
}) {
  if (!input.cmrNumber?.trim()) throw new Error('CMR number required');
  if (!input.contractId) throw new Error('Shipment/CMR requires contractId');
  if (!input.supplierId) throw new Error('Shipment/CMR requires supplierId');
}

try {
  assertCmrRequiresContract({ cmrNumber: 'CMR-1' });
  assert(false, 'should require contract');
} catch {
  assert(true, 'orphan CMR blocked');
}

assertCmrRequiresContract({ cmrNumber: 'CMR-1', contractId: 1, supplierId: 2 });
assert(true, 'valid CMR ok');

const scope = new Map<string, string>();
function registerCmr(companyKey: string, cmr: string) {
  const key = `${companyKey}::${cmr}`;
  if (scope.has(key)) throw new Error('duplicate CMR');
  scope.set(key, cmr);
}
registerCmr('arya', 'CMR-1');
try {
  registerCmr('arya', 'CMR-1');
  assert(false, 'dup');
} catch {
  assert(true, 'duplicate CMR in company blocked');
}
registerCmr('turkmen', 'CMR-1');
assert(true, 'same CMR other company ok');

if (failed) process.exit(1);
console.log('\nAll CMR tests passed');
