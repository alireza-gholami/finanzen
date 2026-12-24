import { pending, today } from './planned.js';
import { euro, label } from './finance.js';

export function transactions(data) {
  const root = document.querySelector('#transactions');
  if (!root.children.length) root.innerHTML = `
    <form>
      <label>Ansicht<select><option>Tatsächlich</option><option>Geplant/Erwartet</option></select></label>
      <label>Suche<input type="search" placeholder="Text oder Betrag"></label>
      <label>Von<input type="date"></label><label>Bis<input type="date"></label>
      <button type="reset">Filter zurücksetzen</button>
    </form><p></p><ul></ul>`;
  const form = root.querySelector('form');
  const [mode, search, from, to] = form.elements;
  const list = root.querySelector('ul');
  form.onsubmit = event => event.preventDefault();
  form.onreset = () => queueMicrotask(() => form.oninput());
  form.oninput = () => {
    const query = search.value.trim().toLowerCase();
    const planned = mode.selectedIndex === 1;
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
      if (!title.toLowerCase().includes(query) &&
          !row.amount.toFixed(2).includes(query.replace(',', '.')) && !euro(row.amount).includes(query)) continue;
      const item = document.createElement('li');
      item.textContent = date.split('-').reverse().join('.') + ' · ' + title + ' · ' + euro(row.amount);
      list.append(item);
      sum += Math.round(row.amount * 100);
    }
    root.querySelector('p').textContent = list.children.length + ' Treffer · ' + euro(sum / 100) +
      (planned ? ' · offen bis ' + end.split('-').reverse().join('.') : '');
  };
  form.oninput();
}
