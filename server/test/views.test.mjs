// Draws every screen with a full set of data. A missing import or deleted constant only fails when its part of a
// screen is actually drawn, so each section needs something to show.
import test from 'node:test';
import assert from 'node:assert';
import { S, emptyState } from '../../public/js/core/state.js';

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

function fill() {
  const now = Date.now();
  Object.assign(S, emptyState());
  S.settings.salaryDay = new Date(Date.now() - 3 * 86400000).getDate() > 28 ? 25 : new Date(Date.now() - 3 * 86400000).getDate();
  S.accounts.mashreq = { name: 'Mashreq', type: 'bank', balance: 1000, balanceDate: ago(1) };
  S.accounts.noon_cc = { name: 'NOON', type: 'credit', balance: 50, balanceDate: ago(1), limit: 1000 };
  const cats = ['Rent', 'Shopping', 'Fuel', 'Dining out', 'Movies', 'Taxi', 'Car', 'Health', 'Other'];
  S.expenses = cats.flatMap((cat, i) => [{ id: 'e' + i, date: ago(1), cat, amount: 100 + i, note: cat, payMethod: 'bank', source: 'n8n', createdAt: now - i },
    { id: 'p' + i, date: ago(40), cat, amount: 50 + i, note: cat, payMethod: 'bank' }]);
  S.incomes = [{ id: 's', date: ago(2), amount: 6000, note: 'Salary' }, { id: 's2', date: ago(33), amount: 6000, note: 'Salary' }];
  S.budgets = { Shopping: 1000 };
  S.renewals = [{ id: 'r', title: 'Car insurance', person: 'Me', cat: 'Car', expiry: ago(-20), remindDays: 60, estCost: 650, link: 'iloe.ae', note: 'quote', history: [] }];
  S.serviceTypes = [{ id: 'oil', name: 'Oil change', months: 10, km: 10000 }];
  S.serviceLog = [{ id: 'l', type: 'oil', date: ago(30), odo: '1000', cost: '100', notes: 'x' }];
  S.indiaAccounts = [{ id: 'n', bank: 'Federal Bank', type: 'NRE', currency: 'INR', balance: 1000, balanceDate: ago(5) }];
  S.indiaTxns = [{ id: 't', accountId: 'n', date: ago(1), amount: 10, kind: 'in', note: 'x', tranId: 'T1', createdAt: now }];
  S.goals = [{ id: 'g', name: 'NRE goal', accountId: 'n', target: 500000, targetDate: ago(-600), contribs: [] },
    { id: 'g2', name: 'AED goal', target: 1000, monthly: 100, contribs: [{ id: 'c', date: ago(3), amount: 100 }] }];
  S.vacations = [{ id: 'v', name: 'Home', dest: 'Kerala', date: ago(-400), budget: 1000, contribs: [{ date: ago(3), amount: 10 }] }];
  S.subscriptions = [{ id: 'sub', name: 'Netflix', amount: 30, cycle: 'monthly', billingDay: 1, status: 'active' }];
  S.borrowedFromFriends = [{ id: 'b', name: 'A', total: 100, monthly: 50, months: 2 }];
  S.loansGiven = [{ id: 'lg', name: 'B', total: 100, monthly: 50, months: 2 }];
  S.loans = [{ id: 'lo', name: 'Car', amount: 100, outstanding: 50, emi: 10 }];
  S.leaveLog = [{ id: 'lv', startDate: ago(10), endDate: ago(8), type: 'annual' }];
  S.remittances = [{ id: 'm', date: ago(4), aed: 10, currency: 'INR', foreign: 230, rate: 23, toIndia: 'n' }];
  S.companyPaid = [{ id: 'cp', date: ago(3), amount: 10, note: 'x', from: 'A' }];
  S.recurring = [{ id: 'rent', name: 'House rent', amount: 2300, cat: 'Rent', active: true }];
}

const screens = { dashboard: 'vDashboard', expenses: 'vExpenses', bankfeed: 'vBankFeed', renewals: 'vRenewals', car: 'vCar', vacation: 'vVacation',
  remittance: 'vRemittance', india: 'vIndia', leave: 'vLeave', loans: 'vLoans', gratuity: 'vGratuity', settings: 'vSettings', search: 'vSearch', goals: 'vGoals' };

test('every screen draws with full data', async () => {
  globalThis.window = globalThis.window || { matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, location: { origin: 'http://x' } };
  globalThis.location = globalThis.location || globalThis.window.location;
  // views schedule small follow-ups (focus a box, show today's rate): give them an empty page to find nothing in
  const el = { addEventListener() {}, setSelectionRange() {}, focus() {}, textContent: '', value: '', classList: { add() {}, remove() {} } };
  globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ ...el }), body: el, activeElement: null, documentElement: el };
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const failures = [];
  for (const [file, fn] of Object.entries(screens)) {
    try {
      const mod = await import(`../../public/js/views/${file}.js`);
      fill();
      const html = mod[fn]();
      assert.equal(typeof html, 'string');
    } catch (e) { failures.push(`${file}: ${e.message}`); }
  }
  assert.deepEqual(failures, []);
});
