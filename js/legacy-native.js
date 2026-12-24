const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Berlin' });
const intervals = new Map([['Monatlich','monatlich'],['Vierteljährlich','quartal'],
  ['Halbjährlich','halbjahr'],['Jährlich','jährlich']]);

function day(value) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw Error('Ungültiges Datum.');
  return berlin.format(new Date(value));
}

function signed(row, value = row.amount) {
  if (!Number.isSafeInteger(Math.round(value * 100)) || !Number.isFinite(value)
    || !['Ausgabe','Einnahme'].includes(row.type) || !row.title?.trim())
    throw Error('Ungültiger Betrag, Titel oder Buchungstyp.');
  return Math.round(Math.abs(value)*100) / 100 * (row.type === 'Ausgabe' ? -1 : 1);
}

function schedule(t, entries) {
  const interval = intervals.get(t.interval);
  if (!interval || !Number.isInteger(t.startMonth) || t.startMonth < 1 || t.startMonth > 12
    || !Number.isInteger(t.dayOfMonth) || t.dayOfMonth < 1 || t.dayOfMonth > 31)
    throw Error('Ungültiger Zeitplan: ' + t.title);
  const last = entries.filter(r => !r.isPlanned).map(r => r.date).sort().at(-1);
  let month = t.startMonth, startDate;
  do {
    const date = Math.min(t.dayOfMonth,new Date(Date.UTC(2026,month,0)).getUTCDate());
    startDate = new Date(Date.UTC(2026,month-1,date)).toISOString().slice(0,10);
    month += {monatlich:1,quartal:3,halbjahr:6,jährlich:12}[interval];
  } while (startDate <= last);
  const override = t.amountOverrides?.find(o => o.year === +startDate.slice(0,4) && o.month === +startDate.slice(5,7));
  return { title:t.title.trim(), legacyTemplateId:t.id, interval, startDate, amount:signed(t,override?.amount ?? t.amount),
    contractEndDate:t.endDate ? day(t.endDate) : null, reminderMuted:t.isReminderDismissed ?? false,
    remindDate:t.reminderSnoozedUntil ? day(t.reminderSnoozedUntil) : null,
    isVariable:t.isVariable ?? false, amountOverrides:t.amountOverrides ?? [] };
}

export function nativeGroups(data, match) {
  const templates = data.templates ?? [], groups = new Map(), used = new Set(), ids = new Set();
  for (const r of data.transactions) {
    const date = day(r.date);
    if (!date.startsWith('2026-') || ids.has(r.id)) continue;
    if (!r.id || typeof r.isPlanned !== 'boolean' || typeof r.isRecurring !== 'boolean')
      throw Error('Ungültige native Buchung.');
    ids.add(r.id);
    const account = r.linkedAccount?.bankName;
    const template = templates.find(t => t.id === r.recurringTemplateId) ??
      ((r.isRecurring || r.isPlanned) && match(r.title,templates.filter(t =>
        t.type === r.type && t.category === r.category && t.mainCategoryName === r.mainCategoryName)));
    const key = JSON.stringify([r.title.trim(),account,r.mainCategoryName,r.category,r.type,template?.id,r.isRecurring]);
    if (!groups.has(key)) groups.set(key,{...r,account,template,entries:[]});
    const amount = signed(r), planned = signed(r,r.plannedAmount ?? r.amount);
    groups.get(key).entries.push({ date, amount, legacyId:r.id, isPlanned:r.isPlanned,
      isRecurring:r.isRecurring, plannedAmount:planned, isManuallyEdited:r.isManuallyEdited ?? false,
      isVariable:r.isVariable ?? false, recurringTemplateId:r.recurringTemplateId ?? template?.id ?? null,
      diffToPlanned:r.isRecurring || r.isPlanned ? Math.round((amount-planned)*100)/100 : null });
    if (template) used.add(template.id);
  }
  for (const t of templates) if (!used.has(t.id)) groups.set(t.id,{...t,template:t,entries:[]});
  const all = [...groups.values()];
  return all.map(g => {
    const rows = g.entries.filter(r => !r.isPlanned);
    const plan = g.template && schedule(g.template,all.filter(x => x.template === g.template).flatMap(x => x.entries));
    return { title:g.title.trim(), account:g.account, category:g.mainCategoryName, sub:g.category,
      rows, plan, recurring:g.isRecurring, pending:g.entries.filter(r => r.isPlanned) };
  }).filter(g => g.rows.length || g.plan || g.pending.length);
}
