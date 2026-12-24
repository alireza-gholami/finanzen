const frame = document.createElement('iframe');
frame.hidden = true;
frame.srcdoc = `<article id="security"></article><script type="module">
  import { setupLock } from '../js/lock.js';
  let cancel;
  Object.defineProperty(document, 'hidden', { value: false });
  Object.defineProperty(navigator, 'credentials', { value: {
    get: () => new Promise(resolve => { cancel = resolve; })
  } });
  setupLock({ getItem: () => '{"id":[1]}' });
  const form = document.querySelector('dialog form');
  const button = form.nextElementSibling;
  console.assert(cancel && form.hidden && button.hidden, 'WebAuthn startet automatisch');
  cancel(null);
  await Promise.resolve();
  console.assert(form.hidden && !button.hidden, 'PIN-Option nach Abbruch');
  button.click();
  console.assert(!form.hidden && button.hidden, 'PIN-Eingabe nach Klick');
  frameElement.remove();
</script>`;
document.body.append(frame);
