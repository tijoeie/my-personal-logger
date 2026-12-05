import { DAY } from '../core/constants.js';
import { S } from '../core/state.js';
import { esc, money, moneyH, today, sum } from '../core/util.js';
import {
  autoLogRecurring, periodOf, prevPeriod, periodLabel, inPeriod, nextSalaryDate,
  mashreqComputed, avgMonthlySpend, totalEMI, accounts, bankBalance, accountName,
} from '../domain/finance.js';
import { allDueItems } from '../domain/schedule.js';
import { periodInsight, quickAddItems, categoryBreakdown } from '../domain/insights.js';
import { PRIMARY, displayName } from '../domain/accounts.js';
import { indiaTotals } from '../domain/india.js';
import { fmtCur } from './india.js';
import { parseISO } from '../core/util.js';
import { expose } from '../ui/form.js';
import { render } from '../ui/shell.js';
import { newActivity } from '../domain/activity.js';
import { salaryPlan } from '../domain/plan.js';
import { goalProgress } from '../domain/goals.js';
import { goalMoney } from './goals.js';
import { upcomingCosts } from '../domain/costs.js';
import { save } from '../core/state.js';
import { fmtTime, fmtDateObj, fmtDate } from '../core/util.js';

const CAT_ICON = { 'Fuel': '⛽', 'Dining out': '🍽️', 'Shopping': '🛒', 'Health': '💊', 'Car': '🚗', 'Taxi': '🚕', 'Movies': '🎬', 'Traffic fines': '🚓',
  'Subscriptions': '📺', 'Salik / Parking': '🅿️', 'Telecom / Internet': '📱', 'Travel': '✈️', 'DEWA / Utilities': '💡' };
let quickItems = [];

function quickAddRow() {
  quickItems = quickAddItems(S.expenses, today());
  return `<div class="quick-row">${quickItems.map((q, i) => `
    <button class="quick-chip" onclick="quickAdd(${i})">
      <span class="qi">${CAT_ICON[q.cat] || '🧾'}</span>
      <span class="qt">${esc(q.cat)}</span>
      <span class="qa">${q.amount != null ? money(q.amount) : 'new'}</span>
    </button>`).join('')}</div>`;
}

function insightCard(p) {
  const i = periodInsight(S.expenses, p, prevPeriod(p), today());
  if (!i.spent) return '';
  const up = i.changePct != null && i.changePct > 0;
  const change = i.changePct == null ? ''
    : `<span class="${up ? 'neg' : 'pos'}">${up ? '▲' : '▼'} ${Math.abs(Math.round(i.changePct))}%</span> vs the same point last period (${money(i.prevSoFar)})`;
  return `<div class="panel insight">
    <h2>Spending insight <small>— day ${i.elapsed} of ${i.length}</small></h2>
    <div class="ins-line"><b>${moneyH(i.spent)}</b> spent so far${change ? ' · ' + change : ''}</div>
    ${i.topCat ? `<div class="ins-line">Top category: <b>${esc(i.topCat)}</b> ${money(i.topAmt)} · ${Math.round(i.topShare)}% of ${i.adjusted ? 'logged ' : ''}spending</div>` : ''}
    ${i.adjusted ? `<div class="ins-line hint">Includes ${money(i.adjusted)} of reconcile adjustments (unlogged spending)</div>` : ''}
    <div class="ins-line">Everyday spending ${money(i.dailyAvg)}/day · on pace for <b>${money(i.projected)}</b> this period${i.prevFull ? ` (last period ${money(i.prevFull)})` : ''}</div>
    ${i.fixed ? `<div class="ins-line hint">${money(i.fixed)} of rent, other fixed and one-off payments is counted once, not per day</div>` : ''}
    ${i.biggest ? `<div class="ins-line hint">Biggest: ${money(i.biggest.amount)} · ${esc(i.biggest.cat || 'Other')}${i.biggest.note ? ' · ' + esc(i.biggest.note) : ''}</div>` : ''}
  </div>`;
}

// Shown for the first week of a salary cycle: what the salary has to cover and what is safe to send home
function planCard(p) {
  if ((today() - p.start) / DAY > 7) return '';
  const pl = salaryPlan(S, today());
  if (!pl) return '';
  const row = (k, v, cls = '') => `<div class="row"><div class="grow sub">${k}</div><span class="amt ${cls}">${v}</span></div>`;
  return `<div class="panel">
    <h2>Salary plan <small>— based on your last ${pl.cycles} cycle${pl.cycles > 1 ? 's' : ''}</small></h2>
    ${row('Salary', money(pl.salary), 'pos')}
    ${row('Usually committed (rent, family, repayments, parking)', '−' + money(pl.committed), 'neg')}
    ${row('Everyday spending', '−' + money(pl.everyday), 'neg')}
    ${row('Cushion (5%)', '−' + money(pl.cushion), 'neg')}
    <div class="row"><div class="grow"><b>${pl.safe > 0 ? 'Safe to send home' : 'Nothing spare at your usual pace'}</b></div><span class="amt ${pl.safe > 0 ? 'pos' : 'neg'}"><b>${pl.safe > 0 ? money(pl.safe) : money(Math.abs(pl.left)) + ' short'}</b></span></div>
    ${pl.oneOff >= 1 ? `<div class="hint">Large one-off costs (car repairs, renewals, payments of AED 1,000 or more) are not included. They came to about ${money(pl.oneOff)} a cycle lately, so keep some back.</div>` : ''}
    ${pl.inr ? `<div class="hint">about ₹${pl.inr.toLocaleString('en-IN')} at your last rate of ${pl.rate}</div>` : ''}
  </div>`;
}

// Money to keep aside for the renewals ahead (registration, insurance, ...), from each one's expected cost
function costsCard() {
  const { items, total } = upcomingCosts(S.renewals, today());
  if (!items.length) return '';
  return `<div class="panel" onclick="switchTab('renewals')" style="cursor:pointer">
    <h2>Renewal costs ahead <small>— approximate</small></h2>
    ${items.map(r => `<div class="row"><div class="grow"><div class="title">${esc(r.title)}</div><div class="sub">${fmtDate(r.expiry)} · ${r.days < 0 ? `<span class="neg">${-r.days} days overdue</span>` : `in ${r.days} days`}${r.link ? ` · <a class="renew-link" href="${esc(r.link)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">Renew online ↗</a>` : ''}</div></div><span class="amt">≈ ${money(r.cost)}</span></div>`).join('')}
    <div class="row"><div class="grow"><b>Total to keep aside</b></div><span class="amt"><b>≈ ${money(total)}</b></span></div>
  </div>`;
}

// Movies and taxi rides are small slices that vanish into "Everything else" on the donut, so they get their own card
function ridesCard(p) {
  const cols = ['Movies', 'Taxi'].map(cat => {
    const list = S.expenses.filter(e => e.cat === cat && e.payMethod !== 'cc_payment' && inPeriod(e.date, p)).sort((a, b) => b.date.localeCompare(a.date));
    return { cat, list, total: sum(list) };
  });
  return `<div class="panel" onclick="switchTab('expenses')" style="cursor:pointer"><h2>Movies and taxi <small>— this cycle</small></h2>
    <div class="duo">${cols.map(c => `<div class="duo-col">
      <div class="duo-head"><span>${CAT_ICON[c.cat]} ${c.cat}</span><b>${money(c.total)}</b></div>
      <div class="sub">${c.list.length ? `${c.list.length} payment${c.list.length > 1 ? 's' : ''}` : 'nothing yet'}</div>
      ${c.list.slice(0, 3).map(e => `<div class="duo-row"><span>${fmtDate(e.date)}</span><span class="duo-name">${esc(e.note || c.cat)}</span><span>${money(e.amount)}</span></div>`).join('')}
    </div>`).join('')}</div></div>`;
}

function goalsCard() {
  const gs = (S.goals || []).map(g => ({ g, s: goalProgress(S, g, today()) })).filter(x => !x.s.done);
  if (!gs.length) return '';
  return `<div class="panel" onclick="switchTab('goals')" style="cursor:pointer"><h2>Savings goals <small>— ${gs.length} active</small></h2>
    ${gs.slice(0, 3).map(({ g, s }) => `<div class="hbar-row"><div class="lbl">${esc(g.icon || '🎯')} ${esc(g.name)}</div><div class="track"><div class="bar" style="width:${Math.max(2, s.pct)}%"></div><span class="val">${goalMoney(s.saved, s)} / ${goalMoney(s.target, s)}</span></div></div>
      ${s.neededMonthly ? `<div class="sub" style="margin:-2px 0 6px">${goalMoney(s.left, s)} to go · ${goalMoney(s.neededMonthly, s)}/month until ${fmtDate(g.targetDate)}</div>` : ''}`).join('')}</div>`;
}

// Donut of where this cycle's money went (SVG ring segments; the ring's circumference is 100 so a slice's length is its percentage)
const DONUT_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#0EA5E9', '#94A3B8'];
function donutCard(p) {
  const { total, slices } = categoryBreakdown(S.expenses, p);
  if (!slices.length) return '';
  let offset = 25;                                          // start at 12 o'clock
  const rings = slices.map((s, i) => {
    const len = Math.max(0.4, s.pct), seg = `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${DONUT_COLORS[i % DONUT_COLORS.length]}" stroke-width="6" stroke-dasharray="${(len - 0.4).toFixed(2)} ${(100 - len + 0.4).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>`;
    offset -= s.pct;
    return seg;
  }).join('');
  return `<div class="panel" onclick="switchTab('expenses')" style="cursor:pointer">
    <h2>Where the money went <small>— this cycle</small></h2>
    <div class="donut-row">
      <svg viewBox="0 0 42 42" class="donut" role="img" aria-label="Spending by category"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="var(--border)" stroke-width="6"></circle>${rings}
        <text x="21" y="20.5" text-anchor="middle" class="donut-v">${Math.round(total).toLocaleString('en')}</text><text x="21" y="26" text-anchor="middle" class="donut-k">AED spent</text></svg>
      <div class="donut-legend">${slices.map((s, i) => `<div class="dl-row"><i style="background:${DONUT_COLORS[i % DONUT_COLORS.length]}"></i><span class="dl-name">${esc(s.cat)}</span><span class="dl-amt">${money(s.amount)}</span><span class="dl-pct">${Math.round(s.pct)}%</span></div>`).join('')}</div>
    </div>
  </div>`;
}

function activityCard() {
  const rows = newActivity(S);
  if (!rows.length) return '';
  const shown = rows.slice(0, 3);
  return `<div class="panel activity">
    <div class="act-head"><b>New activity</b> <span class="sub">${rows.length} new</span><button class="btn small" onclick="markActivitySeen()">Mark seen</button></div>
    ${shown.map(r => `<div class="act-row"><span class="act-t">${esc(r.text)}</span>
      <span class="amt ${r.kind === 'in' ? 'pos' : 'neg'}">${r.kind === 'in' ? '+' : '−'}${r.cur === 'INR' ? fmtCur(r.amount, 'INR') : money(r.amount)}</span></div>`).join('')}
    ${rows.length > shown.length ? `<div class="hint">+${rows.length - shown.length} more</div>` : ''}
  </div>`;
}

expose({ markActivitySeen() { S.activitySeenAt = Date.now(); save(); render(); },
  quickAdd: i => window.addExpense(quickItems[i] || {}) });

// One tile per account the user shows on the dashboard (Settings → Accounts & cards)
const CARD_COLORS = ['card-red', 'card-purple', 'card-amber', 'card-teal', 'card-gray'];
function accountTiles() {
  const p = periodOf(today());
  let ci = 0;
  return accounts().filter(a => a.dashboard !== false).map(a => {
    const name = esc(displayName(a));
    if (a.type === 'bank') {
      const bal = bankBalance(a.id);
      return `<div class="card card-blue" onclick="setBankBalance('${a.id}')" style="cursor:pointer"><div class="k"><i class="ti ti-building-bank" aria-hidden="true"></i> ${name}</div>
        <div class="v ${bal !== null && bal < 0 ? 'neg' : ''}">${bal !== null ? moneyH(bal) : '—'}</div>
        <div class="s">${bal !== null ? 'current balance' : 'tap to set starting balance'}</div></div>`;
    }
    if (a.type === 'debit') {
      const spent = sum(S.expenses.filter(e => e.payMethod === a.id && inPeriod(e.date, p)));
      return `<div class="card card-green" onclick="switchTab('expenses')" style="cursor:pointer"><div class="k"><i class="ti ti-credit-card" aria-hidden="true"></i> ${name}</div>
        <div class="v">${moneyH(spent)}</div>
        <div class="s">spent this period · from ${esc(accountName(a.linkedTo || PRIMARY))}</div></div>`;
    }
    const bal = Number(a.balance || 0), lim = Number(a.limit || 0);
    const pct = lim > 0 ? Math.min(100, Math.round(bal / lim * 100)) : 0;
    const barColor = pct >= 80 ? 'var(--critical)' : pct >= 50 ? 'var(--warning)' : 'var(--series-2)';
    return `<div class="card ${CARD_COLORS[ci++ % CARD_COLORS.length]}" onclick="setCCBalance('${a.id}')" style="cursor:pointer">
      <div class="k"><i class="ti ti-credit-card" aria-hidden="true"></i> ${name}</div>
      <div class="v ${bal > 0 ? 'neg' : 'pos'}">${moneyH(bal)}</div>
      ${lim > 0 ? `<div class="meter"><div style="width:${pct}%;background:${barColor}"></div></div>
      <div class="s">${money(lim - bal)} avail · ${pct}% used</div>` : `<div class="s">${bal > 0 ? 'outstanding' : 'all clear'}</div>`}
    </div>`;
  }).join('') + indiaTile();
}

// One tile for all Indian accounts that are shown on the dashboard
function indiaTile() {
  const shown = (S.indiaAccounts || []).filter(a => !a.hidden && a.dashboard !== false);
  if (!shown.length) return '';
  const t = indiaTotals(shown, S.remittances, S.indiaTxns, parseISO);
  const parts = ['NRE', 'NRO', 'FCNR', 'SAVINGS'].filter(k => t.byType[k]).map(k => `${k === 'SAVINGS' ? 'Savings' : k} ${fmtCur(t.byType[k].amount, t.byType[k].currency)}`);
  return `<div class="card card-amber" onclick="switchTab('india')" style="cursor:pointer">
    <div class="k"><i class="ti ti-currency-rupee" aria-hidden="true"></i> India accounts</div>
    <div class="v">${fmtCur(t.inr, 'INR')}</div>
    <div class="s">${parts.join(' · ') || 'set balances on the India tab'}</div>
  </div>`;
}

export function dueRow(i) {
  return `<div class="row">
    <div class="grow"><div class="title">${esc(i.label)}</div><div class="sub">${esc(i.sub)}</div></div>
    <span class="badge ${i.st.cls}">${i.st.label}</span>
  </div>`;
}

function catChart(p) {
  const byCat = {};
  for (const e of S.expenses.filter(e => inPeriod(e.date, p))) byCat[e.cat] = (byCat[e.cat] || 0) + Number(e.amount);
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return '<div class="empty">No expenses logged this period yet.</div>';
  const max = entries[0][1];
  return entries.map(([cat, amt]) => `
    <div class="hbar-row" title="${esc(cat)}: ${money(amt)}">
      <div class="lbl">${esc(cat)}</div>
      <div class="track"><div class="bar" style="width:${Math.max(2, amt / max * 100)}%"></div><span class="val">${money(amt)}</span></div>
    </div>`).join('');
}

function trendChart() {
  const periods = [];
  let cur = periodOf(today());
  for (let i = 0; i < 6; i++) { periods.unshift(cur); cur = prevPeriod(cur); }
  const vals = periods.map(p => sum(S.expenses.filter(e => inPeriod(e.date, p))));
  const max = Math.max(...vals, 1);
  const short = v => v >= 10000 ? Math.round(v / 1000) + 'k' : (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return `<div class="cols">${vals.map((v, i) => `
      <div class="col" title="${periodLabel(periods[i])}: ${money(v)}">
        <span class="v">${v ? short(v) : ''}</span>
        <div class="bar" style="height:${Math.max(2, v / max * 100)}%"></div>
      </div>`).join('')}</div>
    <div class="cols-x">${periods.map(p => `<span>${p.start.toLocaleDateString('en-GB', { month: 'short' })}</span>`).join('')}</div>
    <div class="hint" style="margin-top:6px">Each bar is a salary period starting on the ${S.settings.salaryDay}th of the labeled month.</div>`;
}

export function vDashboard() {
  autoLogRecurring();
  const p = periodOf(today());
  const spent = sum(S.expenses.filter(e => inPeriod(e.date, p) && e.payMethod !== 'cc_payment'));
  const income = sum(S.incomes.filter(i => inPeriod(i.date, p)));
  const nextSal = nextSalaryDate();
  const salDays = Math.round((nextSal - today()) / DAY);
  const vacTarget = sum(S.vacations, v => v.budget);
  const vacSaved = sum(S.vacations, v => sum(v.contribs || []));
  // emergency fund counts every bank account that has a balance
  const bankBals = accounts().filter(a => a.type === 'bank').map(a => bankBalance(a.id)).filter(v => v !== null);
  const mashreq = bankBals.length ? bankBals.reduce((x, y) => x + y, 0) : null;

  const avg = avgMonthlySpend();
  const efMonths = mashreq !== null && avg > 0 ? mashreq / avg : null;
  const efTarget = S.settings.emergencyMonths || 3;
  const efCls = efMonths === null ? 'gray' : efMonths >= efTarget ? 'green' : efMonths >= 1 ? 'amber' : 'red';
  const efVal = efMonths === null ? '' : efMonths >= efTarget ? 'pos' : efMonths >= 1 ? '' : 'neg';

  const salik = S.salik || {};
  const salikLow = salik.threshold > 0 && salik.balance < salik.threshold;
  const due = allDueItems();
  const attention = due.filter(i => i.st.cls !== 'ok');
  const emi = totalEMI();

  return `
  <div class="dash-pinned">
    ${costsCard()}
    ${activityCard()}
    <div class="section-lbl">Quick add</div>
    ${quickAddRow()}
    <div class="section-lbl">Accounts</div>
    <div class="cards">
      <div class="card card-gray"><div class="k"><i class="ti ti-calendar" aria-hidden="true"></i> Next salary</div><div class="v">${salDays === 0 ? 'Today 🎉' : salDays + ' days'}</div><div class="s">${fmtDateObj(nextSal)} · sometimes early</div></div>
      ${accountTiles()}
    </div>

    <div class="section-lbl">This period · ${periodLabel(p)}</div>
    <div class="cards">
      <div class="card ${spent > income ? 'card-red' : 'card-amber'}"><div class="k"><i class="ti ti-arrow-up" aria-hidden="true"></i> Spent</div><div class="v">${moneyH(spent)}</div><div class="s">${income - spent >= 0 ? `<span class="pos">+${money(income - spent)} left</span>` : `<span class="neg">${money(income - spent)} over</span>`}</div></div>
      <div class="card card-green"><div class="k"><i class="ti ti-arrow-down" aria-hidden="true"></i> Income</div><div class="v">${moneyH(income)}</div><div class="s">${periodLabel(p)}</div></div>
      <div class="card card-teal"><div class="k"><i class="ti ti-plane" aria-hidden="true"></i> Vacation fund</div><div class="v">${moneyH(vacSaved)}</div><div class="s">of ${money(vacTarget)} goal</div></div>
      <div class="card card-${efCls}" title="Based on last 3 periods avg spend${avg ? ' · avg ' + money(avg) + '/mo' : ''}">
        <div class="k"><i class="ti ti-shield" aria-hidden="true"></i> Emergency fund</div>
        <div class="v ${efVal}">${efMonths !== null ? efMonths.toFixed(1) + ' mo' : '—'}</div>
        <div class="s">goal: ${efTarget} months${emi ? ` · EMI: ${money(emi)}/mo` : ''}</div>
      </div>
    </div>

    ${planCard(p)}
    ${insightCard(p)}
    ${donutCard(p)}
    ${ridesCard(p)}
    ${goalsCard()}

    ${salikLow || attention.length ? `
    <div class="section-lbl">Needs attention</div>
    ${salikLow ? `<div class="alert-strip warn"><div class="grow"><div class="al-title"><i class="ti ti-road" aria-hidden="true"></i> Salik balance low</div><div class="al-sub">AED ${salik.balance} remaining · top up to avoid fines</div></div><button class="btn small" onclick="switchTab('car')">Top up</button></div>` : ''}
    ${attention.map(i => `<div class="alert-strip${i.st.cls === 'overdue' ? '' : ' warn'}"><div class="grow"><div class="al-title">${esc(i.label)}</div><div class="al-sub">${esc(i.sub)}</div></div><span class="badge ${i.st.cls}">${i.st.label}</span></div>`).join('')}
    ` : ''}
  </div>

  ${!salikLow && !attention.length ? `<div class="panel"><div class="empty">Nothing urgent 👌</div></div>` : ''}

  <div class="panel">
    <h2>All tracked items <small>— sorted by due date</small></h2>
    ${due.length ? due.map(dueRow).join('') : '<div class="empty">Add renewals and log car services to see follow-ups here.</div>'}
  </div>

  <div class="panel">
    <h2>Spending by category <small>— ${periodLabel(p)}</small></h2>
    ${catChart(p)}
  </div>

  <div class="panel">
    <h2>Last 6 salary periods</h2>
    ${trendChart()}
  </div>`;
}
