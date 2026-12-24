import { euro } from './finance.js';

const palette = ['#499fff','#39d7bd','#ffad45','#b292ff','#ff648a','#64d2ff','#ffd60a'];
const percent = new Intl.NumberFormat('de-DE', { style:'percent', maximumFractionDigits:1 });

function add(parent, tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}

function donut(output, roots, total) {
  const card = add(output, 'article');
  add(card, 'h2', 'Ausgaben nach Kategorie');
  const layout = add(card, 'div', '', 'distribution');
  const ring = add(layout, 'div', '', 'ring');
  ring.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="52" pathLength="100" stroke="var(--field)" fill="none" stroke-width="13"/>
  </svg>`;
  const center = add(ring, 'div');
  add(center, 'small', 'Gesamt');
  add(center, 'strong', euro(total));
  const legend = add(layout, 'ul');
  if (!total) add(legend, 'li', 'Keine Ausgaben im Zeitraum.');
  let offset = 0;
  roots.filter(c => c.actual).forEach((group,i) => {
    const color = palette[i] ?? 'hsl(' + (i * 137.5 % 360) + ' 76% 65%)';
    const share = group.actual / total;
    const arc = ring.querySelector('circle').cloneNode();
    arc.setAttribute('stroke', color);
    arc.setAttribute('stroke-dasharray', share + ' 100');
    arc.setAttribute('stroke-dashoffset', -offset);
    ring.querySelector('svg').append(arc);
    offset += share;
    const row = add(legend, 'li');
    row.style.setProperty('--slice', color);
    add(row, 'span', group.name);
    add(row, 'b', percent.format(share / 100));
  });
}

function drivers(output, stats, categories) {
  const card = add(output, 'article');
  add(card, 'h2', 'Top-Kostentreiber');
  if (!stats.top.length) add(card, 'small', 'Noch keine Ausgaben.');
  stats.top.forEach((item,i) => {
    const row = add(card, 'div', '', 'driver');
    add(row, 'b', String(i+1));
    const title = add(row, 'div', item.title || 'Ausgabe');
    add(title, 'small', item.date.split('-').reverse().join('.') + ' · ' +
      (categories.find(c => c.id === item.categoryId)?.name ?? 'Ohne Kategorie'));
    add(row, 'strong', euro(-item.amount));
  });
  const ai = add(card, 'div', '', 'outlook');
  add(ai, 'b', 'Ausgaben-KI · lokal');
  add(ai, 'small', 'Hochrechnung bis ' + (stats.mode ? 'Jahresende' : 'Monatsende') + ' · letzte 7 Tage');
  add(ai, 'strong', euro(stats.forecast));
  add(ai, 'div', (stats.trend > 0 ? '⚠ +' : '') + euro(stats.trend) + ' zum Vormonat bis zum Vergleichstag',
    stats.trend > 0 ? 'expense' : stats.trend < 0 ? 'income' : '');
  for (const [id,g] of stats.groups) {
    if (g.prior && g.current > g.prior * 1.5)
      add(ai, 'small', '⚠ ' + (categories.find(c => c.id === id)?.name ?? 'Ohne Kategorie') +
        ': ' + euro(g.current) + ' statt ' + euro(g.prior));
  }
}

function balance(row, { name, actual, goal }) {
  const diff = actual - goal;
  const text = add(row, 'div', name);
  add(text, 'small', 'Soll ' + euro(goal / 100));
  const value = add(row, 'div', 'Ist ' + euro(actual / 100), diff > 0 ? 'expense' : diff < 0 ? 'income' : 'exact');
  add(value, 'small', diff ? euro(Math.abs(diff) / 100) + (diff > 0 ? ' darüber' : ' gespart') : 'Im Plan');
}

export function drawAnalysis(output, stats, roots, categories) {
  output.replaceChildren();
  donut(output, roots, stats.total);
  drivers(output, stats, categories);
  add(output, 'h2', 'Soll / Ist');
  if (!roots.length) add(output, 'small', 'Noch keine Kategorien.');
  for (const group of roots) {
    const card = add(output, 'details', '', 'card');
    balance(add(card, 'summary'), group);
    if (!group.children.length) add(card, 'small', 'Keine Unterkategorien');
    for (const child of group.children) balance(add(card, 'div', '', 'subgroup'), child);
  }
}
