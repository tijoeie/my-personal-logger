// What the renewals ahead are expected to cost: those with an estimate that fall due within a year (or are overdue).
const DAY = 86400000;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export function upcomingCosts(renewals, today, horizonDays = 365) {
  const items = (renewals || []).filter(r => r.expiry && Number(r.estCost) > 0)
    .map(r => ({ id: r.id, title: r.title, expiry: r.expiry, days: Math.round((parseISO(r.expiry) - today) / DAY), cost: Number(r.estCost) }))
    .filter(r => r.days <= horizonDays).sort((a, b) => a.days - b.days);
  return { items, total: items.reduce((s, r) => s + r.cost, 0) };
}
