import { parseLegacy, saveLegacy } from '../js/legacy-import.js';
import { legacyButton, preview } from '../js/legacy-import-ui.js';

export async function run({check,db,backup,read,rejects}) {
  const data = await read();
  const list = ['2025-12-01','2026-01-01','2026-02-01','2026-03-01'].map(datum =>
    ({datum,titel:'Internet',betrag:'-32,50',konto:'Giro',kategorie:'Haushalt',unterkategorie:'Netz'}));
  data.categories.push({id:2,parentId:1,name:'Netz'});
  const groups = parseLegacy(JSON.stringify({buchungen:list}),data);
  const [g] = groups;
  check(g.rows.length === 3 && g.rows[0].amount === -32.5 && g.categoryId === 2 && g.accountId === 1);
  check(g.plan.startDate === '2026-04-01' && g.plan.interval === 'monatlich');
  check(legacyButton().textContent.includes('2026'));
  const dialog = preview(groups,data);
  const select = dialog.querySelectorAll('select')[1];
  select.selectedIndex = 1; select.dispatchEvent(new Event('change'));
  dialog.close();
  check(g.categoryId === 1 && await db.exportJSON() === backup);
  await rejects(Promise.resolve().then(() => parseLegacy('[{"date":"2026-02-30"}]',data)));
  try {
    await rejects(saveLegacy([...groups,{...g,accountId:999}]));
    check(await db.exportJSON() === backup);
    check(await saveLegacy(groups) === 3 && await saveLegacy(groups) === 0);
    const saved = await read();
    check(saved.transactions.length === 4 && saved.planned.length === 2 && saved.accounts[0].balance === 1240);
    check(saved.merchants.find(m => m.name === 'Internet')?.count === 3);
  } finally { await db.importJSON(backup); }
}
