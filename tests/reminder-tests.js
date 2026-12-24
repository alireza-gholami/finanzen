export async function run({ test, check, plan, read, shift, today, db, backup }) {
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
}
