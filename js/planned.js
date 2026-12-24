import { database } from './db.js';

export const today = () => {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export function shift(date, months, days = 0) {
  const d = new Date(date + 'T00:00:00Z');
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months + 1, 0);
  d.setUTCDate(Math.min(day, d.getUTCDate()) + days);
  return d.toISOString().slice(0, 10);
}

const periods = { monatlich: 1, quartal: 3, halbjahr: 6, jährlich: 12 };

export function monthlyBudgets(planned, date = today(), transactions = []) {
  const totals = new Map();
  for (const item of occurrences(planned, date)) {
    if (item.amount > 0 || item.due.slice(0, 7) !== date.slice(0, 7)) continue;
    const id = item.categoryId;
    const actual = item.budgetMode && transactions.find(t =>
      t.plannedId === item.id && (t.dueDate ?? t.date) === item.due);
    totals.set(id, (totals.get(id) ?? 0) - Math.round((actual?.amount ?? item.amount) * 100));
  }
  return totals;
}

export function pending({ planned, transactions, categories }, date = today()) {
  if (categories) {
    const budgets = monthlyBudgets(planned, date, transactions);
    // Abgeleiteter Wert im Dashboard-Snapshot, nicht in IndexedDB.
    for (const item of categories) item.monthlyBudget = (budgets.get(item.id) ?? 0) / 100;
  }
  return occurrences(planned, date, transactions);
}

function occurrences(planned, date, transactions = []) {
  const end = date.slice(0, 4) + '-12-31';
  const open = [];
  for (const plan of planned) {
    const { startDate, interval, contractEndDate, id } = plan;
    const custom = interval === 'custom';
    const step = custom ? plan.intervalDays : periods[interval];
    if (!Number.isSafeInteger(step) || step < 1 || !Number.isFinite(plan.amount) || !plan.amount) continue;
    const paid = new Set(transactions.filter(t => t.plannedId === id).map(t => t.dueDate ?? t.date));
    const changes = Array.isArray(plan.adjustments) ? [...plan.adjustments].sort((a,b) =>
      a.date.localeCompare(b.date)) : [];
    let amount = plan.amount, index = 0;
    for (let due = startDate, n = 1; due <= end && (!contractEndDate || due <= contractEndDate); n++) {
      while (index < changes.length && changes[index].date <= due)
        amount = Math.sign(plan.amount) * Math.abs(changes[index++].amount);
      if (!paid.has(due)) open.push({ ...plan, amount, due });
      due = custom ? shift(startDate, 0, n * step) : shift(startDate, n * step);
    }
  }
  return open.sort((a, b) => a.due.localeCompare(b.due));
}

export async function changePlan(plan, action, value) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['planned', 'accounts', 'categories', 'transactions'], 'readwrite');
    const plans = tx.objectStore('planned');
    const accounts = tx.objectStore('accounts');
    const bookings = tx.objectStore('transactions');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Daten geändert oder Eingabe ungültig.'));
    const request = plan.id == null ? null : plans.get(plan.id);
    function apply() {
      const current = request?.result;
      if (request && !current) return tx.abort();
      if (action === 'delete') return plans.delete(plan.id);
      if (action === 'mute') return plans.put({ ...current, reminderMuted: true });
      if (action === 'later') return plans.put({ ...current, remindDate: shift(today(), 0, 28) });
      const row = action === 'save' ? plan : current;
      const account = accounts.get(row.accountId);
      const categories = tx.objectStore('categories');
      const autoIncome = row.amount > 0 && row.categoryId == null;
      const category = autoIncome ? categories.getAll() : categories.get(row.categoryId);
      category.onsuccess = () => {
        if (!account.result || !category.result) return tx.abort();
        if (action === 'save') {
          if (!row.title.trim() || !Number.isFinite(row.amount) || !row.amount || !row.startDate ||
              (row.contractEndDate && row.contractEndDate < row.startDate) ||
              (row.interval === 'custom' ? !Number.isSafeInteger(row.intervalDays) ||
                row.intervalDays < 1 : !periods[row.interval])) return tx.abort();
          if (autoIncome) {
            const income = category.result.find(c => c.parentId == null && c.name === 'Einnahmen');
            if (income) return plans.put({ ...row, categoryId:income.id });
            const add = categories.add({ name:'Einnahmen', parentId:null, monthlyBudget:0 });
            add.onsuccess = () => plans.put({ ...row, categoryId:add.result });
            return;
          }
          return plans.put(row);
        }
        const all = bookings.getAll();
        all.onsuccess = () => {
          const cents = Math.round(value * 100);
          if (!Number.isSafeInteger(cents) || cents <= 0 ||
              current.accountId !== plan.accountId || plan.due > today() ||
              !pending({ planned: [current], transactions: all.result }).some(p =>
                p.due === plan.due && p.amount === plan.amount))
            return tx.abort();
          const { id, title, accountId, categoryId } = current;
          const amount = plan.amount;
          const signed = Math.sign(amount) * cents;
          bookings.add({ title, accountId, categoryId, plannedId: id, date: today(),
            dueDate: plan.due, amount: signed / 100,
            diffToPlanned: current.budgetMode ? 0 : (signed - Math.round(amount * 100)) / 100 });
          accounts.put({ ...account.result, balance: (Math.round(account.result.balance * 100) + signed) / 100 });
        };
      };
    }
    if (request) request.onsuccess = apply;
    else apply();
  });
}
