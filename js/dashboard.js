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

export async function dashboard() {
  const data = JSON.parse(await exportJSON());
  const { accounts, categories, transactions, planned } = data;
  const date = today(), month = date.slice(0, 7);
  const open = pending(data, date);
  const due = open.filter(p => p.due <= date);
  const monthly = open.filter(p => p.due.slice(0, 7) <= month);
  root.replaceChildren();
  reminders(document.querySelector('#alerts'), planned);
  const carousel = add(root, 'article', '');
  carousel.className = 'carousel';
  carousel.tabIndex = 0;
  for (const row of [{ name: 'Gesamtsaldo', balance: sum(accounts, 'balance') }, ...accounts]) {
    const slide = add(carousel, 'div', '');
    if (row.id != null) badge(slide, row, accounts);
    add(slide, 'h2', row.name);
    add(slide, 'strong', euro(row.balance));
  }
  pagination(carousel);
  const preview = add(root, 'article', '');
  for (const sign of [-1, 1]) {
    const matches = p => Math.sign(p.amount) === sign;
    add(preview, 'h2', sign < 0 ? 'Offene Fixkosten' : 'Erwartete Einnahmen');
    add(preview, 'p', 'Bis Monatsende: ' + euro(Math.abs(sum(monthly.filter(matches), 'amount'))));
    add(preview, 'p', 'Bis Jahresende: ' + euro(Math.abs(sum(open.filter(matches), 'amount'))));
  }
  const budgets = add(root, 'article', '');
  add(budgets, 'h2', 'Monatsbudgets');
  for (const category of categories.filter(c => c.monthlyBudget > 0)) {
    const spent = Math.abs(sum(transactions.filter(t => t.categoryId === category.id &&
      t.date.startsWith(month) && t.amount < 0), 'amount'));
    const label = add(budgets, 'label', category.name + ' · ' + euro(spent) + ' / ' + euro(category.monthlyBudget));
    const bar = add(label, 'progress', '');
    bar.max = category.monthlyBudget;
    bar.value = spent;
    if (spent > bar.max) bar.style.accentColor = '#cf493c';
  }
  if (!budgets.querySelector('progress')) add(budgets, 'p', 'Noch keine Budgets festgelegt.');
  const upcoming = add(root, 'article', '');
  add(upcoming, 'h2', 'Anstehende Ausgaben & Einnahmen');
  if (!monthly.length) add(upcoming, 'p', 'Diesen Monat ist nichts mehr offen.');
  for (const p of monthly) {
    const text = p.due.split('-').reverse().join('.') + ' · ' + p.title + ' · ' + euro(p.amount);
    const node = due.includes(p) ? add(upcoming, 'button', text, () => edit(data, p)) : add(upcoming, 'p', text);
    badge(node, accounts.find(a => a.id === p.accountId), accounts);
  }
  const list = add(root, 'article', '');
  add(list, 'h2', 'Fixkosten & Einnahmen');
  const settings = document.querySelector('#plans div');
  settings.replaceChildren();
  document.querySelector('#plans button').onclick = () => edit(data);
  for (const p of planned) for (const parent of [list, settings]) {
    const node = add(parent, 'button', p.title + ' · ' + euro(p.amount) + ' bearbeiten', () => edit(data, p));
    badge(node, accounts.find(a => a.id === p.accountId), accounts);
  }
  if (accounts.length && categories.length) add(list, 'button', '+ Geplant', () => edit(data));
  else add(list, 'p', 'Lege zuerst ein Konto und eine Kategorie an.');
}

const update = () => dashboard().catch(error => {
  document.querySelector('[role=status]').textContent = error.message;
});
new MutationObserver(update).observe(document.querySelector('#balances'), { childList: true, subtree: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
update();
