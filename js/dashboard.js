import { exportJSON } from './db.js';
import { refresh } from './settings.js';
import { pending, today, changePlan } from './planned.js';
import { reminders } from './reminders.js';

const root = document.querySelector('#dashboard');
document.body.insertAdjacentHTML('beforeend', `
  <dialog id="plan-dialog">
    <form>
      <h2>Fixkosten</h2>
      <fieldset>
        <label>Titel<input name="title" required></label>
        <label>Konto<select name="account" required></select></label>
        <label>Kategorie<select name="category" required></select></label>
        <label>Erste Fälligkeit<input type="date" name="startDate" required></label>
        <label>Intervall<select name="interval">
          <option value="monatlich">Monatlich</option><option value="quartal">Vierteljährlich</option>
          <option value="halbjahr">Halbjährlich</option><option value="jährlich">Jährlich</option>
          <option value="custom">Benutzerdefiniert</option>
        </select></label>
        <label>Alle … Tage<input type="number" min="1" max="36500" name="intervalDays" required></label>
        <label>Vertragsende (optional)<input type="date" name="contractEndDate"></label>
      </fieldset>
      <label>Betrag (€)<input type="number" name="amount" min="0.01" step="0.01" required></label>
      <output></output>
      <button name="commit">Speichern</button>
      <button name="remove" formnovalidate>Löschen</button>
      <button type="button" id="cancel-plan">Abbrechen</button>
    </form>
  </dialog>
`);
const modal = document.querySelector('#plan-dialog');
const form = modal.querySelector('form');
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

function edit(data, plan = {}) {
  const booking = !!plan.due;
  const fields = form.elements;
  form.reset();
  form.querySelector('fieldset').disabled = booking;
  form.querySelector('fieldset').hidden = booking;
  for (const key of ['account', 'category']) {
    const rows = key === 'account' ? data.accounts : data.categories;
    fields[key].replaceChildren(...rows.map((row, i) => new Option(row.name, i, false,
      row.id === plan[key + 'Id'])));
  }
  fields.title.value = plan.title ?? '';
  fields.amount.value = plan.amount ? -plan.amount : '';
  fields.startDate.value = plan.startDate ?? today();
  fields.contractEndDate.value = plan.contractEndDate ?? '';
  fields.interval.value = plan.interval ?? 'monatlich';
  fields.intervalDays.value = plan.intervalDays ?? 30;
  fields.interval.onchange = () => {
    fields.intervalDays.parentElement.hidden = fields.intervalDays.disabled = fields.interval.value !== 'custom';
  };
  fields.interval.onchange();
  form.querySelector('h2').textContent = booking ? plan.title + ' bestätigen' : 'Fixkosten & Verträge';
  fields.remove.hidden = booking || plan.id == null;
  fields.commit.textContent = booking ? 'Buchen' : 'Speichern';
  form.querySelector('output').textContent = '';
  form.onsubmit = async event => {
    event.preventDefault();
    if (fields.commit.disabled) return;
    const remove = event.submitter === fields.remove;
    if (remove && !confirm('Fixkosten wirklich löschen?')) return;
    fields.commit.disabled = true;
    try {
      const end = fields.contractEndDate.value || null;
      const amount = fields.amount.valueAsNumber;
      const row = booking || remove ? plan : { ...plan, title: fields.title.value.trim(),
        accountId: data.accounts[fields.account.value].id, categoryId: data.categories[fields.category.value].id,
        amount: -amount, startDate: fields.startDate.value, interval: fields.interval.value,
        intervalDays: fields.intervalDays.valueAsNumber, contractEndDate: end,
        reminderMuted: end === plan.contractEndDate && !!plan.reminderMuted,
        remindDate: end === plan.contractEndDate ? plan.remindDate : null };
      await changePlan(row, remove ? 'delete' : booking ? 'book' : 'save', amount);
      modal.close();
      await refresh();
    } catch (error) { form.querySelector('output').textContent = error.message; }
    finally { fields.commit.disabled = false; }
  };
  modal.showModal();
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
    add(slide, 'h2', row.name);
    add(slide, 'strong', euro(row.balance));
  }
  const preview = add(root, 'article', '');
  add(preview, 'h2', 'Offene Fixkosten');
  add(preview, 'p', 'Bis Monatsende: ' + euro(Math.abs(sum(monthly, 'amount'))));
  add(preview, 'p', 'Bis Jahresende: ' + euro(Math.abs(sum(open, 'amount'))));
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
  add(upcoming, 'h2', 'Anstehende Fixkosten');
  if (!monthly.length) add(upcoming, 'p', 'Diesen Monat ist nichts mehr offen.');
  for (const p of monthly) {
    const text = p.due.split('-').reverse().join('.') + ' · ' + p.title + ' · ' + euro(-p.amount);
    if (due.includes(p)) add(upcoming, 'button', text, () => edit(data, p));
    else add(upcoming, 'p', text);
  }
  const list = add(root, 'article', '');
  add(list, 'h2', 'Fixkosten & Verträge');
  for (const p of planned) add(list, 'button', p.title + ' bearbeiten', () => edit(data, p));
  if (accounts.length && categories.length) add(list, 'button', 'Fixkosten anlegen', () => edit(data));
  else add(list, 'p', 'Lege zuerst ein Konto und eine Kategorie an.');
}

const update = () => dashboard().catch(error => {
  document.querySelector('[role=status]').textContent = error.message;
});
new MutationObserver(update).observe(document.querySelector('#balances'), { childList: true, subtree: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
update();
