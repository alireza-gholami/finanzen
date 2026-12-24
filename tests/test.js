const results = document.querySelector('#results');
let failed = 0;
async function test(name, fn) {
  const item = document.createElement('li');
  results.append(item);
  try {
    await fn();
    item.textContent = '✓ ' + name;
  } catch (error) {
    failed++;
    item.textContent = '✗ ' + name + ': ' + error.message;
  }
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
  const plan = (await read()).planned[0];
  await test('Kalender: Monatsende, Schaltjahr, heute', () => {
    check(shift('2024-05-31', -3) === '2024-02-29' && shift(today(), 0) === today());
  });
  await test('Intervalle, Vertragsende und bezahlte Termine', () => {
    for (const [interval, count] of Object.entries({ monatlich: 12, quartal: 4, halbjahr: 2, jährlich: 1, custom: 12 })) {
      const row = { ...plan, interval, intervalDays: 28, startDate: '2025-01-31' };
      const list = pending({ planned: [row], transactions: [] }, '2025-01-01');
      check(list.length === count);
      row.contractEndDate = row.startDate;
      check(!pending({ planned: [row], transactions: [{ plannedId: row.id, date: row.startDate }] },
        '2025-01-31').length);
    }
  });
  await test('Plan anlegen, ändern und löschen', async () => {
    const { id, ...newPlan } = plan;
    await changePlan(newPlan, 'save');
    const saved = (await read()).planned[1];
    await changePlan({ ...saved, title: 'Neu' }, 'save');
    check((await read()).planned[1].title === 'Neu');
    await changePlan(saved, 'delete');
    check((await read()).planned.length === 1);
  });
  await test('Differenz, Saldo und Doppelbuchungsschutz', async () => {
    const due = pending(await read())[0];
    await changePlan(due, 'book', 67.2);
    await rejects(changePlan(due, 'book', 67.2));
    const data = await read();
    check(data.transactions[1].diffToPlanned === -2.2 && data.accounts[0].balance === 1172.8);
  });
  await db.importJSON(backup);
  const { reminders } = await import('../js/reminders.js');
  await test('Wächter: Frist, Wiedervorlage, Aussetzen, Schließen', async () => {
    const root = document.createElement('div');
    const row = { ...plan, contractEndDate: '2026-05-31' };
    reminders(root, [row], '2026-02-27');
    check(!root.children.length);
    for (const i of [1, 2, 0]) {
      reminders(root, [row], '2026-02-28');
      await root.querySelectorAll('button')[i].onclick();
      check(!root.children.length);
      const saved = (await read()).planned[0];
      if (i === 1) check(saved.remindDate === shift(today(), 0, 28));
      if (i === 2) check(saved.reminderMuted);
    }
    reminders(root, [row], '2026-02-28');
    check(!root.children.length);
  });
  await db.importJSON(backup);
  const { refresh } = await import('../js/settings.js');
  await test('Einstellungen: Konten und Kategorien', async () => {
    await refresh();
    const settings = document.querySelector('#settings').textContent;
    check(settings.includes('Girokonto') && settings.includes('Haushalt'));
  });
  await import('../js/booking.js');
  await test('Schnellbuchung: Konto und Händler aktualisieren', async () => {
    document.querySelector('#quick').click();
    const form = document.querySelector('#booking form');
    const wait = () => new Promise(resolve => setTimeout(resolve, 20));
    for (let i = 0; i < 50 && !form.elements.account.options.length; i++) await wait();
    form.elements.merchant.value = 'Testmarkt';
    form.elements.amount.value = '12';
    for (const select of form.querySelectorAll('select')) select.selectedIndex = select.options.length - 1;
    form.requestSubmit();
    for (let i = 0; i < 50 && (await read()).transactions.length < 2; i++) await wait();
    const data = await read();
    check(data.accounts[0].balance === 1228 && data.merchants.some(m => m.name === 'Testmarkt'));
    await wait();
  });
  await test('Dashboard: Salden, Vorschau, Budget und Bestätigung', async () => {
    const { dashboard } = await import('../js/dashboard.js');
    await dashboard();
    const root = document.querySelector('#dashboard');
    check(root.querySelectorAll('.carousel div').length === 2);
    check(root.textContent.includes('65,00') && root.querySelector('progress').value === 47);
    root.querySelector('button').click();
    const dialog = document.querySelector('#plan-dialog');
    check(dialog.open && dialog.querySelector('[name=amount]').value === '65');
    const form = dialog.querySelector('form');
    await form.onsubmit({ preventDefault() {}, submitter: form.elements.commit });
    check(!dialog.open && (await read()).accounts[0].balance === 1163);
    await dashboard();
    check(root.querySelector('progress').value === 112);
    [...root.querySelectorAll('button')].find(b => b.textContent === 'Fixkosten anlegen').click();
    form.elements.title.value = 'Internet';
    form.elements.amount.value = '25';
    await form.onsubmit({ preventDefault() {}, submitter: form.elements.commit });
    check(!dialog.open && (await read()).planned.length === 2);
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
