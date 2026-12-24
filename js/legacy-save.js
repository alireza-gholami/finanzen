import { access } from './finance.js';

export async function saveLegacy(groups) {
  let added = 0;
  await access(['accounts','categories','transactions','planned','merchants'], (stores,data) => {
    const learned = new Map(), existing = new Map(), ids = new Set();
    const signature = r => JSON.stringify([r.date,r.title.trim().toLowerCase(),r.amount,r.accountId]);
    for (const r of data.transactions) {
      if (r.legacyId) ids.add(r.legacyId);
      const key = signature(r);
      existing.set(key,(existing.get(key) ?? 0)+1);
    }
    for (const {title,name,accountId,categoryId,rows,plan,planId} of groups) {
      if (!data.accounts.some(a => a.id === accountId) || !data.categories.some(c => c.id === categoryId))
        throw Error('Bitte alle Zuordnungen prüfen.');
      const base = {title,accountId,categoryId};
      let linked;
      if (plan) {
        linked = data.planned.find(p => p.accountId === accountId && (planId != null ? p.id === planId :
          plan.legacyTemplateId ? p.legacyTemplateId === plan.legacyTemplateId :
          p.title.toLowerCase() === title.toLowerCase() && p.amount === plan.amount && p.interval === plan.interval));
        if (!linked && planId != null) throw Error('Fixkosten bitte erneut zuordnen.');
        if (!linked) {
          linked = {...base,contractEndDate:null,remindDate:null,reminderMuted:false,...plan,id:crypto.randomUUID()};
          stores.planned.add(linked);
          data.planned.push(linked);
        }
      }
      let count = 0;
      for (const row of rows) {
        const entry = {...base,receipt:null,diffToPlanned:null,...row};
        if (linked) entry.plannedId = linked.id;
        const key = signature(entry);
        if (existing.get(key)) { existing.set(key,existing.get(key)-1); continue; }
        if (row.legacyId && ids.has(row.legacyId)) continue;
        stores.transactions.add(entry);
        count++; added++;
      }
      if (!count && !rows.some(r => r.legacyId)) continue;
      const key = name.toLowerCase();
      const merchant = learned.get(key) ?? {name,defaultCategoryId:categoryId,count:0};
      merchant.count += rows.length;
      learned.set(key,merchant);
    }
    for (const [key,item] of learned)
      if (!data.merchants.some(m => m.name.toLowerCase() === key)) stores.merchants.add(item);
  });
  return added;
}
