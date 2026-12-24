import { access, money, euro } from './finance.js';
import { today } from './planned.js';

export function reconcile(id, value) {
  const target = Math.round(money({ value }) * 100);
  return access(['accounts', 'categories', 'transactions'], (stores, rows) => {
    const account = rows.accounts.find(a => a.id === id);
    if (!account) throw Error('Konto fehlt.');
    const delta = target - Math.round(account.balance * 100);
    if (![target, delta].every(Number.isSafeInteger)) throw Error('Ungültiger Betrag.');
    if (!delta) return;
    const category = rows.categories.find(c => c.name === 'Kassensturz' && c.parentId == null);
    const categoryId = category?.id ?? crypto.randomUUID();
    if (!category) stores.categories.add({ id: categoryId, name: 'Kassensturz', parentId: null });
    stores.accounts.put({ ...account, balance: target / 100 });
    stores.transactions.add({ title: 'Kassensturz / Differenz', amount: delta / 100,
      accountId: id, categoryId, date: today(), receipt: null, diffToPlanned: null });
  });
}

export async function compareBalance(item, refresh) {
  const value = prompt(item.name + ' · App: ' + euro(item.balance) + '\nTatsächlicher Kontostand (€)');
  if (value === null) return;
  try {
    await reconcile(item.id, value);
    await refresh();
  } catch (error) { alert(error.message); }
}
