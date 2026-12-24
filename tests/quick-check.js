export async function run({ test, check, read }) {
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
}
