import test from 'node:test';
import assert from 'node:assert';
import { upcomingCosts } from '../../public/js/domain/costs.js';

test('upcoming renewal costs: only estimated ones within a year, soonest first, with a total', () => {
  const r = upcomingCosts([
    { id: 'b', title: 'Car insurance', expiry: '2027-02-11', estCost: 650 },
    { id: 'a', title: 'Mulkiya', expiry: '2027-01-11', estCost: '500' },
    { id: 'c', title: 'Visa', expiry: '2028-03-20', estCost: 1000 },     // more than a year away
    { id: 'd', title: 'No estimate', expiry: '2026-12-01' },
  ], new Date(2026, 10, 29));
  assert.deepEqual(r.items.map(x => [x.title, x.days, x.cost]), [['Mulkiya', 43, 500], ['Car insurance', 74, 650]]);
  assert.equal(r.total, 1150);
});
