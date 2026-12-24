import { today, shift } from './planned.js';
import { euro, label } from './finance.js';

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
  let total = 0, current = 0, prior = 0, rolling = 0;
  for (const { amount, date: day, categoryId } of rows) {
    if (!(amount < 0)) continue;
    const value = -Math.round(amount * 100) / 100;
    const group = groups.get(categoryId) ?? { total: 0, current: 0, prior: 0 };
    groups.set(categoryId, group);
    if (day >= start && day <= end) { total += value; group.total += value; }
    if (day >= first && day <= date) { current += value; group.current += value; }
    if (day >= previous && day <= cutoff) { prior += value; group.prior += value; }
    if (day >= week && day <= date) rolling += value;
  }
  const average = rolling / 7;
  const forecast = current + average * (Number(last.slice(-2)) - Number(date.slice(-2)));
  return { total, average, forecast, trend: current - prior, groups };
}

export function analysis(data) {
  const root = document.querySelector('#analysis');
  if (!root.children.length) root.innerHTML = `<form class="segments" aria-label="Zeitraum">
    <label><input type="radio" name="period" value="0" checked>Monat</label>
    <label><input type="radio" name="period" value="1">Jahr bis heute</label>
    <label><input type="radio" name="period" value="2">Gesamtjahr</label>
    </form><div class="stack"></div>`;
  const select = root.querySelector('form');
  const output = root.querySelector('div');
  select.onchange = () => {
    const { total, average, forecast, trend, groups } = statistics(data.transactions, Number(select.elements.period.value));
    output.replaceChildren();
    let card = document.createElement('article');
    output.append(card);
    const line = (text, tag = 'p') => {
      const node = document.createElement(tag);
      node.textContent = text;
      card.append(node);
    };
    line('Ausgaben', 'h2');
    line(euro(total), 'strong');
    const warnings = [];
    for (const [id, group] of [...groups].sort((a,b) => b[1].total - a[1].total)) {
      const category = data.categories.find(c => c.id === id);
      const name = category ? label(category, data.categories) : 'Ohne Kategorie';
      if (group.total) line(name + ' · ' + euro(group.total));
      if (group.prior && group.current > group.prior * 1.5)
        warnings.push('⚠ ' + name + ': ' + euro(group.current) + ' statt ' + euro(group.prior));
    }
    card = document.createElement('article');
    output.append(card);
    line('Aktueller Monat', 'h2');
    line('Tagesdurchschnitt (letzte 7 Tage): ' + euro(average));
    line('Hochrechnung bis Monatsende: ' + euro(forecast));
    line('Zum Vormonat bis zum Vergleichstag: ' + (trend > 0 ? '+' : '') + euro(trend));
    if (warnings.length) line('Über 50 % mehr als im Vergleichszeitraum:', 'strong');
    for (const warning of warnings) line(warning);
  };
  select.onchange();
}
