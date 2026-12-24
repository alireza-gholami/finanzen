const key = 'familienfinanzen.lock';
const random = () => crypto.getRandomValues(new Uint8Array(32));

export async function pinHash(pin, salt) {
  if (!/^[0-9]{6,12}$/.test(pin)) throw Error('Bitte 6 bis 12 Ziffern eingeben.');
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: new Uint8Array(salt), iterations: 600000, hash: 'SHA-256'
  }, material, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

export function setupLock(storage = localStorage) {
  const panel = document.querySelector('#security');
  const dialog = document.createElement('dialog');
  document.body.append(dialog);
  dialog.oncancel = event => event.preventDefault();
  dialog.innerHTML = `<h2>App gesperrt</h2><form>
    <label>PIN<input type="password" inputmode="numeric" autocomplete="off" required></label>
    <button>Entsperren</button></form><button>Face ID / Passkey</button><p role="alert"></p>`;
  panel.innerHTML = `<h2>App-Sperre</h2><form>
    <label>PIN (6–12 Ziffern)<input type="password" inputmode="numeric" autocomplete="off" required></label>
    <button>PIN aktivieren</button><button>Face ID / Passkey aktivieren</button>
    </form><button>Jetzt sperren</button><p role="alert"></p>`;
  const [toggle, enroll, manual] = panel.querySelectorAll('button');
  const biometric = dialog.querySelector(':scope > button');
  const read = () => JSON.parse(storage.getItem(key));
  let generation = 0;
  function update(lock) {
    const config = read();
    toggle.textContent = config ? 'Sperre deaktivieren' : 'PIN aktivieren';
    manual.hidden = !config;
    enroll.hidden = !config || !window.PublicKeyCredential || !!config.id;
    biometric.hidden = !config?.id;
    if (lock) {
      generation++;
      for (const root of [panel, dialog]) root.querySelector('input').value = '';
      if (config && !dialog.open) dialog.showModal();
    }
    if (!config) dialog.close();
  }
  async function handle(event) {
    event.preventDefault();
    const version = generation;
    const root = dialog.open ? dialog : panel;
    const input = root.querySelector('input');
    const message = root.querySelector('p');
    message.textContent = '';
    const config = read();
    const pin = input.value;
    input.value = '';
    try {
      if (event.currentTarget === biometric) {
        const result = await navigator.credentials.get({ publicKey: {
          challenge: random(), userVerification: 'required',
          allowCredentials: [{ type: 'public-key', id: new Uint8Array(config.id) }]
        } });
        if (!result || String(new Uint8Array(result.rawId)) !== String(config.id) ||
            !(new Uint8Array(result.response.authenticatorData)[32] & 4)) throw Error();
        if (version === generation) dialog.close();
        return;
      }
      const salt = config?.salt ?? [...random()];
      const hash = await pinHash(pin, salt);
      if (version !== generation) return;
      if (config && hash !== config.hash) throw Error('Falsche PIN.');
      if (root === dialog) return dialog.close();
      if (!config) storage.setItem(key, JSON.stringify({ salt, hash }));
      else if (event.submitter === enroll) {
        const result = await navigator.credentials.create({ publicKey: {
          challenge: random(), rp: { name: 'Familienfinanzen' },
          user: { id: random(), name: 'Lokal', displayName: 'Familienfinanzen' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }
        } });
        if (version !== generation || !result) return;
        storage.setItem(key, JSON.stringify({ ...config, id: [...new Uint8Array(result.rawId)] }));
      } else storage.removeItem(key);
      update(!config);
    } catch (error) {
      message.textContent = error.name === 'Error' && error.message || 'Anmeldung nicht möglich. Bitte PIN verwenden.';
    }
  }
  panel.querySelector('form').onsubmit = dialog.querySelector('form').onsubmit = biometric.onclick = handle;
  manual.onclick = () => update(true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) update(true); });
  window.addEventListener('pagehide', () => update(true));
  window.addEventListener('storage', event => { if (event.key === key) update(true); });
  update(true);
}
