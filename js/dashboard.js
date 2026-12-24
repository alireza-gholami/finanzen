import { exportJSON } from './db.js';
import { edit } from './plan-dialog.js';
import { pending, today } from './planned.js';
import { badge, pagination } from './accounts-ui.js';
import { reminders } from './reminders.js';

const root = document.querySelector('#dashboard');
const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const euro = n => money.format(n);
const sum = (rows, key) => rows.reduce((total, row) => total + Math.round(row[key] * 100), 0) / 100;
function add(parent, tag, text, click) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (click) node.onclick = click;
  parent.append(node);
  return node;
}

export function budget(row, monthly, date) {
  const [year, month, day] = date.split('-').map(Number);
  const days = new Date(year, month, 0).getDate() - day + 1;
  const free = forecast(row, monthly.filter(p => p.amount < 0));
  return { free, daily: free / days };
}

export async function dashboard() {
  const data = JSON.parse(await exportJSON());
  const { accounts, categories, transactions, planned } = data;
  const date = today(), month = date.slice(0, 7);
  const open = pending(data, date);
  const monthly = open.filter(p => p.due.slice(0, 7) <= month);
  root.replaceChildren();
  reminders(document.querySelector('#alerts'), planned);
  const hero = add(root, 'article', '');
  hero.className = 'hero card';
  const carousel = add(hero, 'div', '');
  carousel.className = 'carousel';
  carousel.tabIndex = 0;
  for (const row of [{ name: 'SICHTBARER GESAMTBESTAND', balance: sum(accounts, 'balance') }, ...accounts]) {
    const slide = add(carousel, 'div', '');
    const title = add(slide, 'h2', row.name);
    if (row.id != null) badge(title, row, accounts);
    add(slide, 'strong', euro(row.balance));
    const { free, daily } = budget(row, monthly, date);
    const metrics = add(slide, 'div', '');
    metrics.className = 'hero-metrics';
    add(metrics, 'small', 'Frei verfügbar: ' + euro(free));
    add(metrics, 'small', 'Tagesbudget: ' + euro(daily));
    add(metrics, 'small', 'Prognose Jahresende: ' + euro(forecast(row, open)));
  }
  pagination(carousel);
  const preview = add(root, 'div', '');
  preview.className = 'summary';
  const count = add(preview, 'article', '');
  add(count, 'h2', 'Konten');
  add(count, 'strong', accounts.length);
  const costs = add(preview, 'article', '');
  add(costs, 'h2', 'Fixkosten');
  for (const [period, rows] of [['Monat', monthly], ['Jahr', open]]) {
    const line = add(costs, 'div', period);
    add(line, 'b', euro(Math.abs(sum(rows.filter(p => p.amount < 0), 'amount'))));
  }
  const budgets = add(root, 'article', '');
  const heading = add(budgets, 'div', '');
  heading.className = 'card-head';
  add(heading, 'h2', 'Budget-Status');
  add(heading, 'button', 'Planen', () => document.querySelector('#planning-tab').click());
  add(budgets, 'small', 'T: Tatsächlich / E: Erwartet');
  const pages = add(budgets, 'div', '');
  pages.className = 'carousel budget-pages';
  pages.tabIndex = 0;
  let page;
  for (const [i, category] of categories.filter(c => c.monthlyBudget > 0).entries()) {
    if (i % 3 === 0) page = add(pages, 'div', '');
    const spent = Math.abs(sum(transactions.filter(t => t.categoryId === category.id &&
      t.date.startsWith(month) && t.amount < 0), 'amount'));
    const label = add(page, 'div', '');
    add(label, 'h2', category.name);
    add(label, 'span', 'T: ' + euro(spent) + ' / E: ' + euro(category.monthlyBudget));
    const bar = add(page, 'progress', '');
    bar.setAttribute('aria-label', category.name);
    bar.max = category.monthlyBudget;
    bar.value = spent;
    if (spent > bar.max) bar.style.accentColor = '#cf493c';
  }
  if (page) pagination(pages);
  else add(budgets, 'p', 'Noch keine Budgets festgelegt.');
  const upcoming = add(root, 'article', '');
  const head = add(upcoming, 'div', '');
  head.className = 'card-head';
  add(head, 'h2', 'Anstehende Fixkosten');
  add(head, 'button', 'Verwalten', () => {
    document.querySelector('#planning-tab').click();
    document.querySelector('#plans').scrollIntoView();
  });
  if (!monthly.some(p => p.amount < 0)) add(upcoming, 'p', 'Keine offenen Fixkosten diesen Monat.');
  for (const sign of [-1, 1]) {
    const rows = monthly.filter(p => Math.sign(p.amount) === sign);
    if (sign > 0 && rows.length) add(upcoming, 'h2', 'Erwartete Einnahmen');
    for (const p of rows) {
      const line = add(upcoming, 'div', '');
      line.className = 'due';
      const info = add(line, 'div', '');
      add(info, 'strong', p.title);
      const detail = add(info, 'small', p.due.split('-').reverse().join('.') + ' · ');
      const account = accounts.find(a => a.id === p.accountId);
      badge(add(detail, 'span', account?.name ?? '–'), account, accounts);
      add(line, 'b', euro(p.amount));
      add(line, 'button', 'Buchen', () => edit(data, p));
    }
  }
  const settings = document.querySelector('#plans div');
  settings.replaceChildren();
  document.querySelector('#plans button').onclick = () => edit(data);
  for (const p of planned) {
    const node = add(settings, 'button', p.title + ' · ' + euro(p.amount) + ' bearbeiten', () => edit(data, p));
    badge(node, accounts.find(a => a.id === p.accountId), accounts);
  }
}

export function forecast(row, open) {
  const rows = row.id == null ? open : open.filter(p => p.accountId === row.id);
  return (Math.round(row.balance * 100) + Math.round(sum(rows, 'amount') * 100)) / 100;
}

const update = () => dashboard().catch(error => {
  document.querySelector('[role=status]').textContent = error.message;
});
new MutationObserver(update).observe(document.querySelector('#balances'), { childList: true, subtree: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
update();
