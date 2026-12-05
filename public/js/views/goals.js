import { S } from '../core/state.js';
import { esc, uid, moneyH, today, iso, fmtDate } from '../core/util.js';
import { goalProgress } from '../domain/goals.js';
import { indiaLabel } from '../domain/india.js';
import { openForm, expose, confirmThen } from '../ui/form.js';

const fmtMonth = d => `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;   // MM/YYYY
const list = () => S.goals || [];

// amounts of a goal are whole numbers in its own currency: AED, or the tracked Indian account's rupees
export const goalMoney = (n, s) => (s.account ? `₹${Math.round(n).toLocaleString('en-IN')}` : `AED ${Math.round(n).toLocaleString('en')}`);

// The heart of a goal card, the same on the Goals tab and the dashboard: how much, how far, what to do each month
export function goalSummary(g, s) {
  const fm = n => goalMoney(n, s);
  const pct = s.pct > 0 && s.pct < 10 ? s.pct.toFixed(1) : Math.round(s.pct);
  const stats = s.done ? [] : [
    ['Still to save', fm(s.left)],
    s.neededMonthly ? ['Save each month', fm(s.neededMonthly)] : s.monthly ? ['Saving each month', fm(s.monthly)] : null,
    s.monthsLeft ? ['Months left', s.monthsLeft] : s.eta ? ['Finishes', fmtMonth(s.eta)] : null,
  ].filter(Boolean);
  return `<div class="goal-top"><span class="goal-saved">${fm(s.saved)}</span><span class="goal-of">saved of ${fm(s.target)}</span><span class="goal-pct">${pct}%</span></div>
    <div class="goal-bar"><div style="width:${Math.max(1.5, s.pct)}%"></div></div>
    ${s.done ? '<div class="goal-done">Goal reached 🎉</div>' : `<div class="goal-stats">${stats.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`}`;
}

export function vGoals() {
  return `
  <div class="toolbar"><button class="btn primary" onclick="addGoal()">+ New goal</button></div>
  ${list().length ? list().map(g => {
    const s = goalProgress(S, g, today());
    const fm = n => goalMoney(n, s);
    const foot = [g.targetDate ? `Target date ${fmtDate(g.targetDate)}` : '',
      s.account ? `updates by itself from your ${esc(s.account.type)} balance (last statement ${fmtDate(s.account.balanceDate)})` : esc(g.note || '')].filter(Boolean).join(' · ');
    return `<div class="panel">
      <h2>${esc(g.icon || '🎯')} ${esc(g.name)}</h2>
      ${goalSummary(g, s)}
      ${s.onTrack === false && !s.done && g.monthly ? `<div class="sub warn">At ${fm(g.monthly)} a month you will miss the date.</div>` : ''}
      ${foot ? `<div class="hint" style="margin-top:10px">${foot}</div>` : ''}
      <div class="toolbar" style="margin-top:10px;margin-bottom:0">
        ${s.account ? '' : `<button class="btn small primary" onclick="addGoalSaving('${g.id}')">+ Add savings</button>`}
        <button class="btn small" onclick="editGoal('${g.id}')">Edit</button>
        <button class="btn small danger" onclick="delGoal('${g.id}')">Delete</button>
      </div>
      ${!s.account && (g.contribs || []).length ? `<div style="margin-top:8px">${g.contribs.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map(c => `<div class="row"><div class="grow sub">${fmtDate(c.date)}${c.note ? ' · ' + esc(c.note) : ''}</div><span class="amt pos">+${moneyH(c.amount)}</span><button class="btn small danger" onclick="delGoalSaving('${g.id}','${c.id}')">✕</button></div>`).join('')}</div>` : ''}
    </div>`;
  }).join('') : '<div class="panel"><div class="empty">No savings goals yet.<br>Try an emergency fund, a new car or a laptop. 🎯</div></div>'}`;
}

const fields = (g = {}) => [
  { name: 'name', label: 'Goal', value: g.name, required: true, placeholder: 'e.g. Emergency fund, New car' },
  { name: 'icon', label: 'Emoji (optional)', value: g.icon || '' },
  { name: 'accountId', label: 'Track an Indian account (optional)', type: 'select', value: g.accountId || '', options: [{ v: '', t: 'No, I add savings myself (AED)' }, ...(S.indiaAccounts || []).filter(a => !a.hidden).map(a => ({ v: a.id, t: indiaLabel(a) }))] },
  { name: 'target', label: 'Target amount (AED, or rupees for an Indian account)', type: 'number', step: '1', value: g.target, required: true },
  { name: 'monthly', label: 'Monthly saving (same currency, optional)', type: 'number', step: '1', value: g.monthly || '' },
  { name: 'targetDate', label: 'Wanted by (optional)', type: 'date', value: g.targetDate || '' },
  { name: 'note', label: 'Note', value: g.note || '' },
];
const fromForm = d => ({ accountId: d.accountId || '', name: d.name, icon: d.icon, target: Number(d.target), monthly: Number(d.monthly) || 0, targetDate: d.targetDate || '', note: d.note || '' });

expose({
  addGoal() { openForm('New savings goal', fields(), d => { (S.goals = S.goals || []).push({ id: uid(), ...fromForm(d), contribs: [] }); }); },
  editGoal(id) { const g = list().find(x => x.id === id); if (g) openForm('Edit goal', fields(g), d => Object.assign(g, fromForm(d))); },
  addGoalSaving(id) {
    const g = list().find(x => x.id === id);
    openForm(`Add savings — ${g.name}`, [
      { name: 'amount', label: 'Amount (AED)', type: 'number', step: '0.01', value: g.monthly || '', required: true },
      { name: 'date', label: 'Date', type: 'date', value: iso(today()), required: true },
      { name: 'note', label: 'Note', placeholder: 'optional' },
    ], d => { (g.contribs = g.contribs || []).push({ id: uid(), date: d.date, amount: Number(d.amount), note: d.note || '' }); });
  },
  delGoalSaving(gid, cid) { const g = list().find(x => x.id === gid); if (g) confirmThen('Remove this saving?', () => { g.contribs = g.contribs.filter(c => c.id !== cid); }); },
  delGoal: id => confirmThen('Delete this goal and its savings record?', () => { S.goals = list().filter(g => g.id !== id); }),
});
