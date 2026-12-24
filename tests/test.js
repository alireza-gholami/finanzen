const results = document.querySelector('#results');
let failed = 0;
async function test(name, fn) {
  const item = document.createElement('li'); results.append(item);
  try { await fn(); item.textContent = '✓ ' + name; }
  catch (error) { failed++; item.textContent = '✗ ' + name + ': ' + error.message; }
} import './swipe-test.js';
function check(ok) { if (!ok) throw Error('Erwartung nicht erfüllt'); }
async function rejects(promise) {
  try { await promise; } catch { return; }
  throw Error('Fehler erwartet');
}
const name = 'finanzen-test-' + crypto.randomUUID();
const open = indexedDB.open.bind(indexedDB);
indexedDB.open = (_, version) => open(name, version);
const db = await import('../js/db.js');
const read = async () => JSON.parse(await db.exportJSON());
try {
  if ((await db.database).name !== name) throw Error('Testdatenbank fehlt');
  const html = await (await fetch('../index.html')).text();
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  body.querySelectorAll('script').forEach(node => node.remove());
  document.querySelector('#fixture').append(...body.children);
  await test('DB: leer, Beispiele, Überschreibschutz', async () => {
    check(!(await read()).accounts.length);
    await db.loadExamples();
    await rejects(db.loadExamples());
    check((await read()).accounts.length === 1);
  });
  const backup = await db.exportJSON();
  await test('Altimport: Vorschau, Zuordnung, Fixkosten und Duplikate', async () => (await import('./legacy-test.js')).run({check,db,backup,read,rejects}));
  await test('DB: Import und ungültiges Backup', async () => {
    await db.importJSON(backup);
    await rejects(db.importJSON('{}'));
    check(await db.exportJSON() === backup);
  });
  const { today, shift, pending, changePlan } = await import('../js/planned.js');
  const plan = (await read()).planned[0]; await test('Anpassungen und Budget-Modus', () => import('./planned-test.js'));
  await test('Planung: Formularwechsel', async () => {
    const { planner } = await import('../js/planned-form.js');
    const { updateDirection } = await import('../js/plan-fields.js');
    const form = new DOMParser().parseFromString(planner, 'text/html').querySelector('#editor form');
    const f = form.elements;
    for (const income of [false, true, false]) {
      f.direction.value = income ? '1' : '-1';
      updateDirection(form, [], []);
      check(f.namedItem('title').disabled !== income && f.parent.disabled === income);
      check(f.budgetMode.disabled === income && f.contractEndDate.disabled === income);
    }
    await changePlan({ title:'Gehalt', accountId:plan.accountId, amount:10, startDate:today(), interval:'monatlich' }, 'save');
    const saved = await read(); await db.importJSON(backup); check(saved.categories.some(c => c.id === saved.planned.at(-1).categoryId && c.name === 'Einnahmen'));
  });
  await test('Analyse: Donut, Top 3 und Soll/Ist', () => import('./analysis-test.js'));
  await test('Monatsbudget aus allen Fälligkeiten', async () => {
    const { monthlyBudgets } = await import('../js/planned.js');
    const row = { ...plan, startDate: '2025-02-01', interval: 'custom', intervalDays: 14 };
    check(monthlyBudgets([row], '2025-02-28').get(row.categoryId) === 13000);
  });
  await (await import('./plan-tests.js')).run({ test, check, plan, read, shift, today, db, backup, pending, changePlan, rejects });
  await (await import('./reminder-tests.js')).run({ test, check, plan, read, shift, today, db, backup });
  const { transactions } = await import('../js/transactions.js');
  await test('Suche und Planwechsel', async () => {
    const data = await read(); data.transactions[0].title += ' 999';
    data.transactions[0].event = 'Urlaub Italien'; transactions(data);
    const root = document.querySelector('#transactions');
    const input = root.querySelector('input[type=search]');
    for (const [q, count] of [['markt', 1], ['35,00', 1], ['999', 0], ['italien', 1], ['strom', 0]]) {
      input.value = q;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      check(root.querySelectorAll('li').length === count);
    }
    root.querySelector('input[value=planned]').click();
    check(root.querySelector('.planned li .account-mark') && root.querySelector('.planned li small').textContent === 'Geplant' && root.textContent.includes('Strom'));
    root.querySelector('form').reset(); await Promise.resolve(); check(!root.querySelector('.planned'));
  });
  await test('Analyse: Zeiträume, Trend, Warnung und Prognose', async () => {
    const { statistics, analysis, eventGroups } = await import('../js/analysis.js');
    const rows = ['01-01', '02-02', '03-05', '12-01'].map((day, i) =>
      ({ date: '2025-' + day, amount: i === 2 ? -70 : -10, categoryId: 1 }));
    const stats = [0, 1, 2].map(mode => statistics(rows, mode, '2025-03-07'));
    check(stats.map(s => s.total).join() === '70,90,100');
    check(stats[0].trend === 60 && stats[0].average === 10 && stats[0].forecast === 310);
    analysis({ transactions: [{ date: today(), amount: -70 }, { date: shift(today(), -1), amount: -10 }], categories: [] });
    check(document.querySelector('#analysis').textContent.includes('⚠'));
    await import('./events-test.js').then(m => m.run({ check, rows, analysis, eventGroups, db, backup }));
  });
  document.querySelector('#settings').insertAdjacentHTML('beforebegin', '<div id="planning"></div>');
  const { refresh } = await import('../js/settings.js');
  await test('Konten in Einstellungen, Kategorien und Verträge in Planung', async () => {
    await refresh();
    const settings = document.querySelector('#settings').textContent;
    check(settings.includes('Girokonto') && !settings.includes('Kategorien'));
    check(document.querySelector('#planning').textContent.includes('Haushalt') && document.querySelector('#planning #plans'));
    check(!document.querySelector('#planning [name=parent]').form.elements.amount);
    const { groupCategories } = await import('../js/plan-fields.js');
    groupCategories(document.querySelector('#planning'));
    check(document.querySelector('#planning .category-card span')?.textContent === 'Haushalt');
  });
  await test('PIN prüfen, sperren und entsperren', async () => (await import('./pin-check.js')).verifyPin(check, rejects));
  await import('../js/booking.js');
  await test('Schnellbuchung: Konto und Händler aktualisieren', async () => {
    document.querySelector('#quick').click();
    const form = document.querySelector('#booking form');
    const wait = () => new Promise(resolve => setTimeout(resolve, 20));
    for (let i = 0; i < 50 && !form.elements.account.options.length; i++) await wait();
    form.elements.merchant.value = 'Testmarkt';
    form.elements.amount.value = '12'; form.elements.occasion.value = 'Italien';
    for (const select of form.querySelectorAll('select')) select.selectedIndex = select.options.length - 1;
    form.elements.remember.checked = true; form.requestSubmit();
    for (let i = 0; i < 50 && (await read()).transactions.length < 2; i++) await wait();
    const data = await read();
    check(data.accounts[0].balance === 1228 && data.merchants.some(m => m.name === 'Testmarkt'));
    check(data.transactions.at(-1).event === 'Italien'); await wait();
    await import('./events-test.js').then(m => m.active(check, form));
  });
  await test('Dashboard: Salden, Vorschau, Budget und Bestätigung', async () =>
    (await import('./dashboard-check.js')).verify({ check, read, pending }));
  await test('Tagesbudget inkl. Schalttag', async () => {
    const { budget } = await import('../js/dashboard.js');
    const rows = [plan, { ...plan, amount: 50 }, { ...plan, accountId: 2 }];
    const row = { id: plan.accountId, balance: 75 };
    check(budget(row, rows, '2024-02-28').daily === 5 && budget(row, rows, '2024-02-29').daily === 10);
  });
  await test('Kassensturz: Minus, Gleichstand und Plus', async () => {
    const { reconcile } = await import('../js/reconcile.js');
    const n = (await read()).transactions.length;
    for (const value of ['-2,01', '-2,01', '0,10']) await reconcile(plan.accountId, value);
    const data = await read();
    check(data.accounts[0].balance === 0.1 && data.transactions.length === n + 2 && data.transactions.at(-1).amount === 2.11);
  });
  await test('Beleg: Altbackup, JPEG und Vollbild', async () => {
    const { compress, attachReceipt } = await import('../js/receipts.js');
    const data = JSON.parse(backup); delete data.transactions[0].receipt;
    await db.importJSON(JSON.stringify(data)); check((await read()).transactions[0].receipt === null);
    const canvas = document.createElement('canvas'); canvas.width = 1600;
    const jpeg = await compress(await new Promise(resolve => canvas.toBlob(resolve)));
    const img = new Image(); img.src = jpeg; await img.decode(); check(img.width === 800);
    const node = document.createElement('div'); attachReceipt(node, jpeg); node.firstChild.click();
    const dialog = document.querySelector('dialog[open] img[alt=Kassenbon]').parentNode; dialog.close();
  });
} catch (error) {
  await test('Initialisierung', () => { throw error; });
} finally {
  document.querySelector('#quick')?.remove();
  (await db.database).close();
  indexedDB.deleteDatabase(name);
  document.querySelector('#summary').textContent = results.children.length + ' Tests · ' + failed + ' Fehler';
}
import './lock-fallback.js';
