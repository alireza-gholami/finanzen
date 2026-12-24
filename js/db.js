const keys = {
  accounts: 'id', categories: 'id', planned: 'id', transactions: 'id', merchants: 'name'
};
keys.profile = 'name';
const stores = Object.keys(keys);

export const database = new Promise((resolve, reject) => {
  const request = indexedDB.open('familienfinanzen', 2);
  request.onupgradeneeded = () => {
    for (const [name, keyPath] of Object.entries(keys)) {
      if (request.result.objectStoreNames.contains(name)) continue;
      request.result.createObjectStore(name, { keyPath, autoIncrement: keyPath === 'id' });
    }
  };
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    request.result.onversionchange = () => request.result.close();
    resolve(request.result);
  };
});

async function run(mode, execute) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const result = {};
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || new Error('Datenbankaktion abgebrochen.'));
    try {
      for (const name of stores) execute(tx.objectStore(name), name, result);
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

export async function exportJSON() {
  const data = await run('readonly', (store, name, result) => {
    const request = store.getAll();
    request.onsuccess = () => { result[name] = request.result; };
  });
  for (const row of data.transactions) row.receipt ??= null;
  return JSON.stringify(data, null, 2);
}

const fields = {
  profile: ['name'],
  accounts: ['name', 'type', 'balance'],
  categories: ['name'],
  planned: ['title', 'amount', 'accountId', 'categoryId', 'startDate', 'interval'],
  transactions: ['title', 'amount', 'date', 'accountId', 'categoryId'],
  merchants: ['name', 'defaultCategoryId', 'count']
};
const validKey = value => Number.isFinite(value) || (typeof value === 'string' && value.trim());

function validRow(name, row) {
  if (!row || !validKey(row[keys[name]])) return false;
  if (name === 'transactions' && row.event != null && typeof row.event !== 'string') return false;
  return fields[name].every(field => {
    const value = row[field];
    if (field.endsWith('Id')) return validKey(value);
    if (['balance', 'amount', 'count'].includes(field)) return Number.isFinite(value);
    return typeof value === 'string' && value.trim();
  });
}

export async function importJSON(json) {
  const data = JSON.parse(json);
  if (data && typeof data === 'object') data.profile ??= [];
  for (const name of stores) {
    if (!Array.isArray(data?.[name]) || !data[name].every(row => validRow(name, row))) {
      throw new Error('Ungültiges Backup: ' + name);
    }
  }
  for (const row of data.transactions) row.receipt ??= null;
  await run('readwrite', (store, name) => {
    store.clear();
    for (const row of data[name]) store.add(row);
  });
}

export async function loadExamples() {
  const now = new Date();
  const date = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const data = {
    accounts: [{ id: 1, name: 'Girokonto', type: 'Bank', balance: 1240 }],
    categories: [{ id: 1, name: 'Haushalt', parentId: null }],
    planned: [{ id: 1, title: 'Strom', amount: -65, accountId: 1, categoryId: 1,
      startDate: date, interval: 'monatlich', contractEndDate: null, remindDate: null,
      reminderMuted: false }],
    transactions: [{ id: 1, title: 'Wochenmarkt', amount: -35, date, accountId: 1,
      categoryId: 1, diffToPlanned: null }],
    merchants: [{ name: 'Wochenmarkt', defaultCategoryId: 1, count: 1 }]
  };
  let occupied = false;
  await run('readwrite', (store, name) => {
    if (name === 'profile') return;
    const request = store.count();
    request.onsuccess = () => {
      if (request.result) {
        occupied = true;
        store.transaction.abort();
      } else {
        for (const row of data[name]) store.add(row);
      }
    };
  }).catch(error => {
    if (occupied) throw new Error('Beispieldaten nur bei leerer Datenbank möglich.');
    throw error;
  });
}
