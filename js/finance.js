import { database } from './db.js';

const currency = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
export const euro = value => currency.format(value);
export const key = id => JSON.stringify(id);
export function money(input) {
  const value = input.value.trim().replace(',', '.');
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(value)) throw Error('Betrag prüfen, z. B. 12,50.');
  return Number(value);
}
export function label(category, categories) {
  const parent = categories.find(item => item.id === category.parentId);
  return parent ? parent.name + ' › ' + category.name : category.name;
}

export async function access(names, change, writeOnly = []) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...names, ...writeOnly], change ? 'readwrite' : 'readonly');
    const stores = {}, rows = {};
    let pending = names.length;
    tx.oncomplete = () => resolve(rows);
    tx.onabort = () => reject(tx.error || Error('Speichern fehlgeschlagen.'));
    for (const name of names) {
      const store = stores[name] = tx.objectStore(name);
      const request = store.getAll();
      request.onsuccess = () => {
        rows[name] = request.result;
        if (--pending) return;
        try { change?.(stores, rows); }
        catch (error) { tx.abort(); reject(error); }
      };
    }
  });
}

export function remove(name, id) {
  const category = name === 'categories';
  const field = category ? 'categoryId' : 'accountId';
  return access([name, 'planned', 'transactions', 'merchants'], (stores, rows) => {
    if (category && rows.categories.some(item => item.parentId === id))
      throw Error('Bitte zuerst die Unterkategorien löschen.');
    if ([rows.planned, rows.transactions].some(list => list.some(item => item[field] === id)))
      throw Error('Löschen nicht möglich: Es gibt verknüpfte Buchungen oder Fixkosten.');
    if (category) for (const merchant of rows.merchants) {
      if (merchant.defaultCategoryId === id) stores.merchants.delete(merchant.name);
    }
    stores[name].delete(id);
  });
}

export function spend(title, amount, accountId, categoryId) {
  return access(['accounts', 'categories', 'merchants'], (stores, rows) => {
    const account = rows.accounts.find(item => item.id === accountId);
    if (!account || !rows.categories.some(item => item.id === categoryId))
      throw Error('Konto oder Kategorie fehlt.');
    const known = rows.merchants.find(item => item.name.toLowerCase() === title.toLowerCase());
    title = known?.name ?? title;
    const now = new Date();
    const date = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    account.balance = (Math.round(account.balance * 100) - Math.round(amount * 100)) / 100;
    stores.accounts.put(account);
    stores.merchants.put({ name: title, defaultCategoryId: categoryId, count: (known?.count ?? 0) + 1 });
    stores.accounts.transaction.objectStore('transactions').add({
      title, amount: -amount, accountId, categoryId, date, diffToPlanned: null
    });
  }, ['transactions']);
}
