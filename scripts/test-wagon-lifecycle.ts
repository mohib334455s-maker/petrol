/**
 * Wagon lifecycle transition graph + double-unload guards.
 */
import {
  canTransitionWagon,
  canStartUnload,
  isWagonAlreadyUnloaded,
  assertWagonTransition,
} from '../src/lib/wagon-lifecycle';

let failed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('FAIL', msg);
    failed++;
  } else console.log('OK', msg);
}

assert(canTransitionWagon('planned', 'loaded').ok, 'planned→loaded');
assert(!canTransitionWagon('planned', 'unloaded').ok, 'planned→unloaded blocked');
assert(canTransitionWagon('arrived', 'waiting_unload').ok, 'arrived→waiting_unload');
assert(canTransitionWagon('unloading', 'unloaded').ok, 'unloading→unloaded');
assert(!canTransitionWagon('unloaded', 'planned').ok, 'unloaded→planned blocked');

assert(isWagonAlreadyUnloaded('unloaded'), 'unloaded detected');
assert(isWagonAlreadyUnloaded('closed'), 'closed detected');
assert(!isWagonAlreadyUnloaded('arrived'), 'arrived not unloaded');

assert(!canStartUnload('planned').ok, 'cannot unload from planned');
assert(canStartUnload('waiting_unload').ok, 'can unload waiting');
assert(!canStartUnload('unloaded').ok, 'cannot double unload');

try {
  assertWagonTransition('planned', 'unloaded');
  assert(false, 'assert should throw');
} catch {
  assert(true, 'assertWagonTransition throws');
}

if (failed) {
  process.exit(1);
}
console.log('\nAll wagon lifecycle tests passed');
