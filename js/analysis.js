import { today, shift, pending } from './planned.js';
import { drawAnalysis } from './analysis-charts.js';
import { euro } from './finance.js';

export function eventGroups(rows, year) {
  const groups = new Map();
  for (const row of rows) {
    const name = row.event?.trim();
    if (!name || row.date.slice(0, 4) !== year) continue;
    const key = name.toLowerCase();
    const group = groups.get(key) ?? { name, cents: 0, items: [] };
    group.items.push(row);
    group.cents += Math.round(row.amount * 100);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a,b) => a.name.localeCompare(b.name, 'de'));
}

function showEvents(card, rows) {
  const year = card.querySelector('select');
  const current = today().slice(0, 4);
  const selected = year.value || current;
  const years = new Set([current, ...rows.filter(r => r.event).map(r => r.date.slice(0, 4))]);
  year.replaceChildren(...[...years].sort().reverse().map(y => new Option(y, y)));
  year.value = years.has(selected) ? selected : current;
  const list = card.querySelector('div');
  year.onchange = () => {
    list.replaceChildren();
    for (const group of eventGroups(rows, year.value)) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      const count = group.items.length;
      summary.textContent = group.name + ' · ' + count + (count === 1 ? ' Buchung' : ' Buchungen');
      const total = document.createElement('b');
      total.textContent = euro(group.cents / 100);
      summary.append(total);
      details.append(summary);
      for (const row of group.items.sort((a,b) => b.date.localeCompare(a.date))) {
        const line = document.createElement('p');
        line.textContent = row.date.split('-').reverse().join('.') + ' · ' + row.title + ' · ' + euro(row.amount);
        details.append(line);
      }
      list.append(details);
    }
    if (!list.childElementCount) list.textContent = 'Keine Ereignisse in diesem Jahr.';
  };
  year.onchange();
}

export function statistics(rows, mode, date = today()) {
  const year = date.slice(0, 4);
  const first = date.slice(0, 8) + '01';
  const last = shift(first, 1, -1);
  const start = mode ? year + '-01-01' : first;
  const end = mode === 2 ? year + '-12-31' : date;
  const previous = shift(first, -1);
  const cutoff = date === last ? shift(first, 0, -1) : shift(date, -1);
  const week = shift(date, 0, -6);
  const groups = new Map();
  const expenses = [];
  let total = 0, current = 0, prior = 0, rolling = 0, elapsed = 0;
  for (const row of rows) {
    const { amount, date: day, categoryId } = row;
    if (!(amount < 0)) continue;
    const value = Math.round(-amount * 100);
    const group = groups.get(categoryId) ?? { total: 0, current: 0, prior: 0 };
    groups.set(categoryId, group);
    if (day >= start && day <= end) {
      total += value; group.total += value; expenses.push(row);
      if (day <= date) elapsed += value;
    }
    if (day >= first && day <= date) { current += value; group.current += value; }
    if (day >= previous && day <= cutoff) { prior += value; group.prior += value; }
    if (day >= week && day <= date) rolling += value;
  }
  const average = rolling / 700;
  const horizon = mode ? year + '-12-31' : last;
  const days = (Date.parse(horizon) - Date.parse(date)) / 86400000;
  const forecast = elapsed / 100 + average * days;
  const top = expenses.sort((a,b) => a.amount - b.amount).slice(0,3);
  for (const group of groups.values()) {
    group.total /= 100; group.current /= 100; group.prior /= 100;
  }
  return { total:total / 100, average, forecast, trend:(current - prior) / 100, groups,
    top, start, end:mode === 1 ? date : horizon, date, mode };
}

export function comparison({ categories, planned = [], transactions }, stats) {
  const nodes = new Map(categories.map(c => [c.id, { ...c, actual:0, goal:0, children:[] }]));
  const unknown = { name:'Ohne Kategorie', actual:0, goal:0, children:[] };
  const roots = [];
  for (const node of nodes.values()) {
    const parent = nodes.get(node.parentId);
    if (parent && parent.parentId == null) parent.children.push(node);
    else roots.push(node);
  }
  for (const [id, group] of stats.groups)
    (nodes.get(id) ?? unknown).actual += Math.round(group.total * 100);
  for (const item of pending({ planned, transactions:[] }, stats.date)) {
    if (item.amount >= 0 || item.due < stats.start || item.due > stats.end) continue;
    const paid = item.budgetMode && transactions.find(t => t.plannedId === item.id &&
      (t.dueDate ?? t.date) === item.due && t.date <= stats.end);
    (nodes.get(item.categoryId) ?? unknown).goal += Math.round(-(paid?.amount ?? item.amount) * 100);
  }
  if (unknown.actual || unknown.goal) roots.push(unknown);
  for (const root of roots) {
    if (root.children.length && (root.actual || root.goal))
      root.children.unshift({ name:'Direkt gebucht', actual:root.actual, goal:root.goal });
    if (root.children.length) {
      root.actual = root.children.reduce((sum,c) => sum + c.actual, 0);
      root.goal = root.children.reduce((sum,c) => sum + c.goal, 0);
    }
  }
  return roots.sort((a,b) => b.actual - a.actual);
}

export function analysis(data) {
  const root = document.querySelector('#analysis');
  if (!root.children.length) root.innerHTML = `<form class="segments" aria-label="Zeitraum">
    <label><input type="radio" name="period" value="0" checked>Monat</label>
    <label><input type="radio" name="period" value="1">Jahr bis heute (YTD)</label>
    <label><input type="radio" name="period" value="2">Gesamtes Jahr</label>
    </form><div class="stack"></div>
    <article class="events"><h2>Besondere Ereignisse (Jahresübersicht)</h2>
      <label>Jahr<select></select></label><div></div></article>`;
  showEvents(root.querySelector('.events'), data.transactions);
  const select = root.querySelector('form');
  const output = root.querySelector('div');
  select.onchange = () => {
    const stats = statistics(data.transactions, Number(select.elements.period.value));
    drawAnalysis(output, stats, comparison(data, stats), data.categories);
  };
  select.onchange();
}
