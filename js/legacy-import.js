import { nativeGroups } from './legacy-native.js';
export { saveLegacy } from './legacy-save.js';

const norm = s => String(s ?? '').toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[^\p{L}\d]/gu, '');

function match(text, items) {
  const a = norm(text);
  if (!a) return;
  let best, score = .54;
  for (const item of items) {
    const b = norm(item.name ?? item.title);
    if (!b) continue;
    if (a === b) return item;
    const pairs = new Set();
    for (let i = 1; i < b.length; i++) pairs.add(b.slice(i-1,i+1));
    const hits = new Set();
    for (let i = 1; i < a.length; i++) {
      const pair = a.slice(i-1,i+1);
      if (pairs.has(pair)) hits.add(pair);
    }
    const value = Math.min(a.length,b.length) >= 3 && (a.includes(b) || b.includes(a))
      ? .8 + .2 * Math.min(a.length,b.length)/Math.max(a.length,b.length)
      : 2 * hits.size / Math.max(1,a.length + b.length - 2);
    if (value > score) { best = item; score = value; }
  }
  return best;
}

function recurrence(rows) {
  const dates = rows.map(r => r.date).sort();
  if (dates.length < 3 || rows.some(r => r.amount >= 0 || r.amount !== rows[0].amount)) return;
  const months = dates.map(d => Number(d.slice(5,7)));
  const days = dates.map(d => Number(d.slice(8)));
  const step = months[1] - months[0];
  if (![1,3].includes(step) || months.some((m,i) => m !== months[0] + i*step)
    || Math.max(...days) - Math.min(...days) > 3) return;
  const month = months.at(-1) + step;
  const day = Math.min(Math.max(...days), new Date(Date.UTC(2026,month,0)).getUTCDate());
  return { interval: step === 1 ? 'monatlich' : 'quartal',
    startDate: new Date(Date.UTC(2026,month-1,day)).toISOString().slice(0,10) };
}

export function suggestPlan(g, planned) {
  const plan = g.plan;
  if (!plan) return;
  const options = planned.filter(p => (g.accountId == null || p.accountId === g.accountId)
    && Math.sign(p.amount) === Math.sign(plan.amount));
  const found = options.find(p => plan.legacyTemplateId && p.legacyTemplateId === plan.legacyTemplateId)
    ?? match(plan.title,options.filter(p => p.interval === plan.interval)) ?? match(plan.title,options);
  g.planId = found?.id ?? null;
  g.accountId ??= found?.accountId ?? null;
  g.categoryId ??= found?.categoryId ?? null;
}

export function parseLegacy(json, { accounts, categories, merchants = [], planned = [] }) {
  const data = JSON.parse(json.replace(/^\uFEFF/, ''));
  const list = Array.isArray(data) ? data : data?.transactions ?? data?.buchungen ?? data?.entries;
  if (!Array.isArray(list)) throw Error('JSON-Liste mit Buchungen erwartet.');
  if (!accounts.length || !categories.length) throw Error('Bitte zuerst Konto und Kategorie anlegen.');
  const groups = new Map();
  if (data.templates || data.transactions?.some(r => r?.linkedAccount || r?.mainCategoryName)) {
    const result = nativeGroups(data,match);
    if (!result.length) throw Error('Keine Buchungen aus 2026.');
    for (const g of result) {
      const parent = match(g.category,categories.filter(c => c.parentId == null));
      const child = match(g.sub,categories.filter(c => parent ? c.parentId === parent.id : c.parentId != null));
      g.name = g.title;
      g.source = [g.account,g.category,g.sub].filter(Boolean).join(' › ');
      g.accountId = match(g.account,accounts)?.id ?? (accounts.length === 1 ? accounts[0].id : null);
      g.categoryId = (child ?? parent ?? match(g.sub,categories))?.id ?? match(g.name,merchants)?.defaultCategoryId
        ?? (categories.length === 1 ? categories[0].id : null);
      const next = g.pending.sort((a,b) => a.date.localeCompare(b.date))[0];
      const last = g.rows.slice().sort((a,b) => a.date.localeCompare(b.date)).at(-1);
      if (!g.plan && (next || g.recurring)) {
        const start = new Date((next ?? last).date);
        if (!next) {
          const end = new Date(Date.UTC(2026,start.getUTCMonth()+2,0));
          start.setUTCMonth(start.getUTCMonth()+1,Math.min(start.getUTCDate(),end.getUTCDate()));
        }
        g.plan = { title:g.title,amount:(next ?? last).plannedAmount,interval:'monatlich',
          startDate:start.toISOString().slice(0,10),...recurrence(g.rows) };
      }
      suggestPlan(g,planned);
    }
    return result;
  }
  for (const [i,r] of list.entries()) {
    const invalid = Error('Ungültige Buchung Nr. ' + (i+1));
    const date = String(r?.date ?? r?.datum).trim()
      .replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, '$3-$2-$1').replace(/T\d\d:\d\d.*$/, '');
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date))
      || new Date(date).toISOString().slice(0,10) !== date) throw invalid;
    if (!date.startsWith('2026-')) continue;
    const title = r.title ?? r.titel ?? r.merchant ?? r.händler ?? r.name ?? r.description ?? r.beschreibung;
    let raw = String(r.amount ?? r.betrag).trim().replace(/\s*€$/, '');
    if (/^[+-]?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(raw)) raw = raw.replaceAll('.', '');
    if (typeof title !== 'string' || !title.trim() || !/^[+-]?\d+([.,]\d{1,2})?$/.test(raw)) throw invalid;
    let amount = Number(raw.replace(',', '.'));
    if (!Number.isSafeInteger(Math.round(amount*100))) throw invalid;
    if (['expense','ausgabe','debit'].includes(norm(r.type ?? r.typ))) amount = -Math.abs(amount);
    const account = r.account ?? r.konto ?? data.accounts?.find?.(a => a.id === r.accountId)?.name;
    const category = r.category ?? r.kategorie ?? data.categories?.find?.(c => c.id === r.categoryId)?.name;
    const sub = r.subcategory ?? r.subCategory ?? r.unterkategorie;
    const name = String(r.merchant ?? r.händler ?? title).trim() || title.trim();
    const key = JSON.stringify([title.trim(),name,account,category,sub,amount < 0]);
    if (!groups.has(key)) {
      const parent = match(category, categories.filter(c => c.parentId == null));
      const child = match(sub, categories.filter(c => parent ? c.parentId === parent.id : c.parentId != null));
      const cat = child ?? match(category,categories);
      const accountId = match(account ?? title,accounts)?.id ?? (accounts.length === 1 ? accounts[0].id : null);
      const categoryId = cat?.id ?? match(name,merchants)?.defaultCategoryId
        ?? match(title,categories)?.id ?? (categories.length === 1 ? categories[0].id : null);
      groups.set(key,{ title:title.trim(), name, accountId, categoryId, rows:[],
        source:[account,category,sub].filter(Boolean).join(' › ') });
    }
    groups.get(key).rows.push({ date, amount });
  }
  if (!groups.size) throw Error('Keine Buchungen aus 2026.');
  return [...groups.values()].map(g => {
    const plan = recurrence(g.rows);
    if (plan) g.plan = {...plan,title:g.title,amount:g.rows[0].amount};
    suggestPlan(g,planned);
    return g;
  });
}
