export async function run({ test, check, plan, read, shift, today, db, backup, pending, changePlan, rejects }) {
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
}
