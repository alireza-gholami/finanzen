import { badge } from './accounts-ui.js';
import { edit } from './plan-dialog.js';
import { pending, today } from './planned.js';
import { euro, label } from './finance.js';

export function transactions(data) {
  const root = document.querySelector('#transactions');
  if (!root.children.length) root.innerHTML = `
    <form>
      <label>Suche<input type="search" placeholder="Titel, Kategorie oder Betrag"></label>
      <button type="button">+ Geplant</button>
      <label>Ansicht<select><option>Tatsächlich</option><option>Geplant</option></select></label>
      <label>Von<input type="date"></label><label>Bis<input type="date"></label>
      <button type="reset">Filter zurücksetzen</button>
    </form><p></p><ul></ul>`;
  const form = root.querySelector('form');
  const [search, create, mode, from, to] = form.elements;
  create.onclick = () => edit(data);
  const list = root.querySelector('ul');
  form.onsubmit = event => event.preventDefault();
  form.onreset = () => queueMicrotask(() => form.oninput());
  form.oninput = () => {
    const query = search.value.trim().toLowerCase();
    const numeric = /^[+-]?\d+(?:[.,]\d*)?$/.test(query);
    const planned = mode.selectedIndex === 1;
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
      const title = [row.title, category && label(category, data.categories), account?.name].filter(Boolean).join(' · ');
      const amount = (row.amount > 0 ? '+' : '') + row.amount.toFixed(2);
      if (numeric ? !amount.includes(query.replace(',', '.')) :
          ![row.title, category && label(category, data.categories)].join(' ').toLowerCase().includes(query)) continue;
      const item = document.createElement('li');
      badge(item, account, data.accounts);
      item.textContent = date.split('-').reverse().join('.') + ' · ' + title + ' · ' + euro(row.amount);
      if (planned) {
        const tag = document.createElement('small');
        tag.textContent = 'Geplant';
        item.prepend(tag);
      }
      list.append(item);
      sum += Math.round(row.amount * 100);
    }
    root.querySelector('p').textContent = list.children.length + ' Treffer · ' + euro(sum / 100) +
      (planned ? ' · offen bis ' + end.split('-').reverse().join('.') : '');
  };
  form.oninput();
}
