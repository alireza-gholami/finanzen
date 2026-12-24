import { attachReceipt } from './receipts.js';
import { badge } from './accounts-ui.js';
import { edit } from './plan-dialog.js';
import { changePlan, pending, today } from './planned.js';
import { access, euro, label } from './finance.js';
import { undoBooking } from './undo-booking.js';
import { refresh } from './settings.js';
import { swipeDelete } from './swipe-delete.js';

export function transactions(data) {
  const root = document.querySelector('#transactions');
  if (!root.children.length) root.innerHTML = `
    <form class="card filters">
      <div class="segments" role="group" aria-label="Ansicht">
        <label><input type="radio" name="mode" checked>Tatsächlich</label>
        <label><input type="radio" name="mode" value="planned">Geplant</label>
      </div>
      <label>Suche<input type="search" placeholder="Titel, Kategorie, Betrag, Anlass"></label>
      <button type="button">+ Geplant</button>
      <label>Von<input type="date"></label><label>Bis<input type="date"></label>
      <button type="reset">Filter zurücksetzen</button>
    </form><article><p></p><ul></ul></article>`;
  const form = root.querySelector('form');
  const [, , search, create, from, to] = form.elements;
  create.onclick = () => edit(data);
  const list = root.querySelector('ul');
  form.onsubmit = event => event.preventDefault();
  form.onreset = () => queueMicrotask(() => form.oninput());
  form.oninput = () => {
    const query = search.value.trim().toLowerCase();
    const numeric = /^[+-]?\d+(?:[.,]\d*)?$/.test(query);
    const planned = form.elements.mode.value === 'planned';
    list.classList.toggle('planned', planned);
    const end = to.value || (from.value > today() ? from.value : today()).slice(0, 4) + '-12-31';
    const rows = planned ? pending({ planned: data.planned, transactions: data.transactions }, end)
      : [...data.transactions].sort((a,b) => b.date.localeCompare(a.date));
    list.replaceChildren();
    let sum = 0;
    for (const row of rows) {
      const date = planned ? row.due : row.date;
      if (date < from.value || (to.value && date > to.value)) continue;
      const category = data.categories.find(c => c.id === row.categoryId);
      const account = data.accounts.find(a => a.id === row.accountId);
      const amount = (row.amount > 0 ? '+' : '') + row.amount.toFixed(2);
      if (!row.event?.toLowerCase().includes(query) && (numeric ? !amount.includes(query.replace(',', '.')) :
          ![row.title, category && label(category, data.categories)].join(' ').toLowerCase().includes(query))) continue;
      const item = document.createElement('div');
      item.className = 'row';
      const info = document.createElement('div'), value = document.createElement('b');
      const detail = document.createElement('small'), mark = document.createElement('span');
      info.textContent = row.title;
      if (!planned) attachReceipt(info, row.receipt);
      detail.textContent = [date.split('-').reverse().join('.'), category && label(category, data.categories)].filter(Boolean).join(' · ');
      mark.textContent = account?.name ?? '–';
      badge(mark, account, data.accounts);
      info.append(detail, mark);
      if (row.event) {
        const tag = document.createElement('span');
        tag.className = 'event-tag';
        tag.textContent = row.event;
        info.append(tag);
      }
      value.textContent = (row.amount > 0 ? '+' : '') + euro(row.amount);
      value.className = row.amount > 0 ? 'income' : 'expense';
      item.append(info, value);
      if (planned) {
        const tag = document.createElement('small');
        tag.textContent = 'Geplant';
        info.prepend(tag);
      }
      const name = planned ? 'Gesamten Plan „' + row.title + '“' : row.title;
      list.append(swipeDelete(item, name, async () => {
        if (planned) await changePlan(row, 'delete');
        else await undoBooking(row.id, access);
        await refresh();
      }, 'li'));
      sum += Math.round(row.amount * 100);
    }
    root.querySelector('p').textContent = list.children.length + ' Treffer · ' + euro(sum / 100) +
      (planned ? ' · offen bis ' + end.split('-').reverse().join('.') : '');
  };
  form.oninput();
}
