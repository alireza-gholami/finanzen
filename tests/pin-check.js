export async function verifyPin(check, rejects) {
  const { pinHash, setupLock } = await import('../js/lock.js');
  await rejects(pinHash('123', [1]));
  let value = null;
  setupLock({ getItem: () => value, setItem: (_, v) => value = v, removeItem: () => value = null });
  const panel = document.querySelector('#security form');
  const submit = async (form, pin) => {
    form.elements[0].value = pin;
    await form.onsubmit({ preventDefault() {}, submitter: form.elements[1] });
  };
  await submit(panel, '123456');
  const dialog = document.querySelector('dialog[open]');
  check(dialog && !value.includes('123456'));
  await submit(dialog.querySelector('form'), '654321');
  check(dialog.open);
  await submit(dialog.querySelector('form'), '123456');
  check(!dialog.open);
  await submit(panel, '123456');
  check(!value);
}
