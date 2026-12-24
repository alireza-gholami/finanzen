const results = document.querySelector('#results');
let failed = 0;
async function test(name, fn) {
  const item = document.createElement('li'); results.append(item);
  try { await fn(); item.textContent = '✓ ' + name; }
  catch (error) { failed++; item.textContent = '✗ ' + name + ': ' + error.message; }
}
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
  await test('PIN prüfen, sperren und entsperren', async () => {
    await (await import('./pin-check.js')).verifyPin(check, rejects);
  });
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
  await test('Dashboard: Salden, Vorschau, Budget und Bestätigung', async () => {
    const { dashboard, forecast } = await import('../js/dashboard.js');
    check(forecast({ id: 1, balance: 10 }, [{ accountId: 1, amount: -2 }, { accountId: 2, amount: 5 }]) === 8);
    await dashboard();
    const root = document.querySelector('#dashboard');
    check(root.querySelectorAll('.hero .carousel > div').length === 2);
    check(root.textContent.includes('65,00') && root.querySelector('progress').value === 47);
    check(root.querySelectorAll('.account-dots button').length === 2 && root.querySelector('[aria-current=true]'));
    root.querySelector('.due button').click();
    const dialog = document.querySelector('#plan-dialog');
    check(dialog.open && dialog.querySelector('[name=amount]').value === '65');
    const form = dialog.querySelector('form'); await form.onsubmit({ preventDefault() {}, submitter: form.elements.commit });
    check(!dialog.open && (await read()).accounts[0].balance === 1163);
    await dashboard();
    const progress = root.querySelector('progress');
    check(progress.max === 65 && progress.getAttribute('value') === '112');
    document.querySelector('#plans button').click(); form.elements.direction.value = '1';
    form.elements.title.value = 'Internet';
    form.elements.amount.value = '25';
    await form.onsubmit({ preventDefault() {}, submitter: form.elements.commit });
    check(!dialog.open && (await read()).planned[1].amount === 25);
    check(pending(await read()).some(p => p.amount === 25));
    await dashboard();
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
