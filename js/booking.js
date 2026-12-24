import { access, euro, key, label, money, spend } from './finance.js';
import { refresh } from './settings.js';
import { today } from './planned.js';
import { database } from './db.js';

import { compress } from './receipts.js';
function bookExpense(title, value, accountId, categoryId, event, receipt) {
  if (!event && !receipt) return spend(title, value, accountId, categoryId);
  return access(['accounts', 'categories', 'merchants', 'transactions'], (stores, rows) => {
    const account = rows.accounts.find(a => a.id === accountId);
    if (!account || !rows.categories.some(c => c.id === categoryId))
      throw Error('Konto oder Kategorie fehlt.');
    const cents = Math.round(value * 100);
    const balance = Math.round(account.balance * 100) - cents;
    if (!Number.isSafeInteger(cents) || !Number.isSafeInteger(balance)) throw Error('Ungültiger Betrag.');
    account.balance = balance / 100;
    stores.accounts.put(account);
    const known = rows.merchants.find(m => m.name.toLowerCase() === title.toLowerCase());
    stores.merchants.put({ name: known?.name ?? title, defaultCategoryId: categoryId, count: (known?.count ?? 0) + 1 });
    stores.transactions.add({ title, amount: -cents / 100, accountId, categoryId, event,
      date: today(), diffToPlanned: null, receipt });
  });
}

const plus = document.createElement('button');
plus.id = 'quick';
plus.textContent = '+';
plus.setAttribute('aria-label', 'Ausgabe buchen');
const dialog = document.createElement('dialog');
dialog.id = 'booking';
dialog.setAttribute('aria-labelledby', 'booking-title');
dialog.innerHTML = `
  <h2 id="booking-title">Ausgabe für heute</h2>
  <form>
    <label>Händler<input name="merchant" autocomplete="off" maxlength="100" required autofocus></label>
    <div id="suggestions"></div>
    <label>Betrag (€)<input name="amount" inputmode="decimal" placeholder="0,00" required></label>
    <label>Konto<select name="account" required></select></label>
    <label>Kategorie<select name="category" required></select></label>
    <label>Ereignis / Anlass<input name="occasion" list="occasions" maxlength="100"
      placeholder="z. B. Urlaub Italien" autocomplete="off"></label>
    <datalist id="occasions"></datalist>
    <label>📷 Beleg (optional)<input type="file" name="receipt" accept="image/*"></label>
    <label class="remember">Als aktives Ereignis merken<input type="checkbox" role="switch" name="remember"></label>
    <output></output>
    <button>Buchen</button><button type="button">Abbrechen</button>
  </form>`;
document.body.append(plus, dialog);
const form = dialog.querySelector('form');
const { merchant, amount, account, category, occasion, remember } = form.elements;
let activeKey;
remember.onchange = () => {
  if (!remember.checked) localStorage.removeItem(activeKey);
};
const suggestions = dialog.querySelector('#suggestions');
const submit = form.querySelector('button');
const output = form.querySelector('output');
dialog.querySelector('[type=button]').onclick = () => dialog.close();
let merchants, manual;

plus.onclick = async () => {
  try {
    const data = await access(['accounts', 'categories', 'merchants', 'transactions']);
    if (!data.accounts.length || !data.categories.length) {
      document.querySelector('nav button:last-child').click();
      alert('Bitte zuerst ein Konto und eine Kategorie anlegen.');
      return;
    }
    form.reset();
    activeKey = (await database).name + '.activeEvent';
    const names = new Map();
    for (const row of data.transactions) {
      const name = row.event?.trim();
      if (name) names.set(name.toLowerCase(), name);
    }
    occasion.list.replaceChildren(...[...names.values()].sort().map(name => new Option(name, name)));
    occasion.value = names.get(localStorage.getItem(activeKey)?.toLowerCase()) ?? '';
    remember.checked = !!occasion.value;
    manual = false;
    suggestions.replaceChildren();
    output.value = '';
    merchants = data.merchants.sort((a, b) => b.count - a.count);
    account.replaceChildren();
    category.replaceChildren(new Option('Bitte auswählen', ''));
    for (const item of data.accounts)
      account.add(new Option(item.name + ' · ' + euro(item.balance), key(item.id)));
    for (const item of data.categories)
      category.add(new Option(label(item, data.categories), key(item.id)));
    dialog.showModal();
  } catch (error) { alert(error.message); }
};

category.onchange = () => { manual = true; };
merchant.oninput = () => {
  const prefix = merchant.value.trim().toLowerCase();
  const matches = prefix ? merchants.filter(item => item.name.toLowerCase().startsWith(prefix)) : [];
  const exact = matches.find(item => item.name.toLowerCase() === prefix);
  if (!manual) category.value = key((exact ?? matches[0])?.defaultCategoryId) ?? '';
  suggestions.replaceChildren();
  if (exact) return;
  for (const item of matches.slice(0, 5)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = item.name;
    button.onclick = () => {
      merchant.value = item.name;
      if (!manual) category.value = key(item.defaultCategoryId);
      suggestions.replaceChildren();
      amount.focus();
    };
    suggestions.append(button);
  }
};

form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    const title = merchant.value.trim();
    if (!title) throw Error('Bitte einen Händler eingeben.');
    const value = money(amount);
    if (value <= 0) throw Error('Bitte einen positiven Betrag eingeben.');
    const name = occasion.value.trim();
    if (remember.checked && !name) throw Error('Bitte ein Ereignis zum Merken eingeben.');
    const file = form.elements.receipt.files[0];
    const receipt = await compress(file);
    if (!dialog.open || file !== form.elements.receipt.files[0]) return;
    const result = await bookExpense(title, value, JSON.parse(account.value), JSON.parse(category.value), name, receipt);
    const updated = result.accounts.find(item => key(item.id) === account.value);
    dialog.close();
    if (remember.checked) {
      try { localStorage.setItem(activeKey, name); }
      catch { alert('Gebucht, aber das Ereignis konnte nicht gemerkt werden.'); }
    }
    document.querySelector('[role=status]').textContent =
      title + ' gebucht. ' + updated.name + ': ' + euro(updated.balance);
    await refresh();
  } catch (error) {
    if (dialog.open) output.value = error.message;
    else alert(error.message);
  } finally { submit.disabled = false; }
};
