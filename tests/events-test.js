export async function active(check, form) {
  const quick = document.querySelector('#quick');
  const { occasion, remember } = form.elements;
  await quick.onclick();
  check(occasion.value === 'Italien' && remember.checked && occasion.list.options.length === 1);
  remember.click();
  form.closest('dialog').close();
  await quick.onclick();
  check(!occasion.value && !remember.checked);
  form.closest('dialog').close();
}

export async function run({ check, rows, analysis, eventGroups, db, backup }) {
  const transactions = [
    { ...rows[0], event: ' Italien ', title: 'Hotel', amount: -10.11 },
    { ...rows[1], event: 'italien', title: 'Eis', amount: -2.22 },
    { ...rows[2], event: 'Italien', title: 'Taxi', date: '2024-12-31' },
    rows[3]
  ];
  const groups = eventGroups(transactions, '2025');
  check(groups.length === 1 && groups[0].cents === -1233 && groups[0].items.length === 2);
  analysis({ transactions, categories: [], planned: [] });
  const card = document.querySelector('#analysis .events');
  const year = card.querySelector('select');
  year.value = '2025'; year.onchange();
  check(card.querySelector('summary').textContent.includes('2 Buchungen'));
  check(card.querySelectorAll('details p').length === 2 && !card.textContent.includes('Taxi'));
  const data = JSON.parse(backup);
  data.transactions[0].event = 'Italien';
  await db.importJSON(JSON.stringify(data));
  check(JSON.parse(await db.exportJSON()).transactions[0].event === 'Italien');
  await db.importJSON(backup);
}
