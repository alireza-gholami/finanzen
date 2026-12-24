import { exportJSON } from './db.js';
import { swipeDelete } from './swipe-delete.js';
import { changePlan, today } from './planned.js';
import { planner } from './planned-form.js';
import { updateDirection, groupCategories } from './plan-fields.js';

const root = document.querySelector('#planning');
root.insertAdjacentHTML('afterbegin', planner);
new MutationObserver(() => groupCategories(root)).observe(root, { childList:true, subtree:true });
groupCategories(root);
const editor = root.querySelector('#editor'), form = editor.querySelector('form');
const f = form.elements, changes = form.querySelector('.changes'), list = root.querySelector('#schedule div');
const money = new Intl.NumberFormat('de-DE', { style:'currency', currency:'EUR' });
let accounts = [], categories = [], editing = null;

function options(select, rows, empty, selected) {
  select.replaceChildren(new Option(empty, ''));
  for (const row of rows) select.add(new Option(row.name, row.id));
  select.value = String(selected ?? '');
  if (select.selectedIndex < 0) select.selectedIndex = 0;
}

function fields(item = {}) {
  const cat = categories.find(c => c.id === item.categoryId);
  options(f.parent, categories.filter(c => c.parentId == null), 'Auswählen', cat?.parentId ?? cat?.id);
  f.parent.onchange();
  if (cat?.parentId != null) f.child.value = cat.id;
  options(f.account, accounts, 'Auswählen', item.accountId ?? accounts[0]?.id);
  f.account.onchange();
  f.interval.onchange();
  updateDirection(form, accounts, categories);
}

for (const radio of f.direction) radio.onchange = () => {
  form.querySelector('output').textContent = '';
  updateDirection(form, accounts, categories);
};

f.parent.onchange = () => {
  const children = categories.filter(c => c.parentId != null && String(c.parentId) === f.parent.value);
  options(f.child, children, 'Keine');
  f.child.disabled = !children.length;
};
f.account.onchange = () => {
  const account = accounts.find(a => String(a.id) === f.account.value);
  f.account.parentElement.style.setProperty('--account', account?.color || 'var(--accent)');
};
f.interval.onchange = () => {
  f.intervalDays.parentElement.hidden = f.intervalDays.disabled = f.interval.value !== 'custom';
};
f.add.onclick = (_, item = {}) => {
  const row = document.createElement('div');
  row.innerHTML = `<label>Ab Datum<input type="date" required></label>
    <label>Neu (€)<input type="number" inputmode="decimal" step=".01" min=".01" required></label>
    <button class="link" type="button" aria-label="Anpassung entfernen">✕</button>`;
  const [date, amount] = row.querySelectorAll('input');
  date.value = item.date ?? '';
  amount.value = item.amount ?? '';
  row.querySelector('button').onclick = () => row.remove();
  changes.append(row);
};
form.addEventListener('invalid', e => {
  if (changes.contains(e.target)) form.querySelector('details').open = true;
}, true);

function edit(item = {}) {
  editing = item.id == null ? null : item;
  editor.querySelector('h2').textContent = editing ? 'Plan bearbeiten' : 'Neu planen';
  form.querySelector('.actions').hidden = !editing;
  form.querySelector('output').textContent = '';
  f.namedItem('title').value = item.amount > 0 ? item.title : '';
  f.direction.value = item.amount > 0 ? '1' : '-1';
  f.amount.value = Math.abs(item.amount) || '';
  f.startDate.value = item.startDate ?? today();
  f.interval.value = item.interval ?? 'monatlich';
  f.intervalDays.value = item.intervalDays ?? '';
  f.budgetMode.checked = !!item.budgetMode;
  f.contractEndDate.value = item.contractEndDate ?? '';
  changes.replaceChildren();
  for (const change of item.adjustments ?? []) f.add.onclick(null, change);
  form.querySelector('details').open = !!changes.childElementCount;
  fields(item);
}
form.onreset = e => { e.preventDefault(); edit(); };
form.onsubmit = async e => {
  e.preventDefault();
  const adjustments = [...changes.children].map(row => {
    const [date, amount] = row.querySelectorAll('input');
    return { date:date.value, amount:amount.valueAsNumber };
  }).sort((a,b) => a.date.localeCompare(b.date));
  const income = f.direction.value === '1';
  const category = income ? null : categories.find(c => String(c.id) === (f.child.value || f.parent.value));
  const contractEndDate = income ? null : f.contractEndDate.value || null, startDate = f.startDate.value;
  if ((contractEndDate && contractEndDate < startDate) || adjustments.some(({date}, i) =>
    date < startDate || (contractEndDate && date > contractEndDate) || date === adjustments[i-1]?.date)) {
    form.querySelector('output').textContent = 'Datumsbereich und doppelte Anpassungen prüfen.';
    return;
  }
  await persist({ ...editing, title:income ? f.namedItem('title').value.trim() : category.name,
    amount:f.direction.value * f.amount.valueAsNumber,
    accountId:accounts[f.account.selectedIndex-1].id,
    categoryId:income && editing?.amount > 0 ? editing.categoryId : category?.id ?? null,
    interval:f.interval.value, intervalDays:f.intervalDays.disabled ? null : f.intervalDays.valueAsNumber,
    budgetMode:!income && f.budgetMode.checked, adjustments, startDate, contractEndDate,
    ...(editing?.contractEndDate === contractEndDate ? {} : { reminderMuted:false, remindDate:null }) }, 'save');
};
f.erase.remove();
async function persist(item, action) {
  try {
    await changePlan(item, action);
    edit();
    document.dispatchEvent(new Event('finance-update'));
  } catch (error) { form.querySelector('output').textContent = error.message; }
}

async function render() {
  const data = JSON.parse(await exportJSON());
  accounts = data.accounts;
  categories = data.categories.sort((a,b) => a.name.localeCompare(b.name, 'de'));
  fields({ accountId:accounts.find(a => String(a.id) === f.account.value)?.id,
    categoryId:categories.find(c => String(c.id) === (f.child.value || f.parent.value))?.id });
  list.replaceChildren();
  if (!data.planned.length) list.innerHTML = '<p>Noch keine Einträge.</p>';
  for (const item of data.planned) {
    const account = accounts.find(a => a.id === item.accountId);
    const button = document.createElement('button');
    button.className = 'entry';
    button.innerHTML = '<span></span><b></b><small></small><span class="account-mark"></span>';
    const [title, amount, info, bank] = button.children;
    title.textContent = item.title;
    amount.className = item.amount > 0 ? 'income' : 'expense';
    const current = item.adjustments?.filter(a => a.date <= today()).at(-1);
    amount.textContent = money.format(current ? Math.sign(item.amount)*current.amount : item.amount);
    info.textContent = [item.amount < 0 && categories.find(c => c.id === item.categoryId && c.name !== item.title)?.name,
      item.interval === 'custom' ? 'alle ' + item.intervalDays + ' Tage' : item.interval,
      'ab ' + item.startDate.split('-').reverse().join('.'),
      item.contractEndDate && 'bis ' + item.contractEndDate.split('-').reverse().join('.'),
      item.budgetMode && 'Budget'].filter(Boolean).join(' · ');
    bank.textContent = account?.name ?? 'Kein Konto';
    bank.style.setProperty('--account', account?.color || 'var(--accent)');
    button.onclick = () => { edit(item); root.scrollIntoView(); };
    list.append(swipeDelete(button, 'Plan „' + item.title + '“', () => persist(item, 'delete')));
  }
}
edit();
document.addEventListener('finance-update', render);
render();
