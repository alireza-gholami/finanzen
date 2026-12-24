export async function verify({ check, read, pending }) {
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
}
