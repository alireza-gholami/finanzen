import { access, euro, key, label, money, remove } from './finance.js';

const root = document.querySelector('#settings');
const avatar = document.querySelector('header img');
const fallback = avatar.src;
root.innerHTML = `
  <article><h2>Profil</h2><form>
    <label>Name<input name="title" required maxlength="60"></label>
    <label>Profilbild<input name="photo" type="file" accept="image/*"></label>
    <button>Profil speichern</button>
  </form></article>
  <article><h2>Konten</h2><div></div><form>
    <label>Kontoname<input name="title" required maxlength="60"></label>
    <label>Kontoart<select name="kind"><option>Bank</option><option>Bargeld</option></select></label>
    <label>Startguthaben (€)<input name="amount" inputmode="decimal" value="0" required></label>
    <button>Konto anlegen</button>
  </form></article>
  <article><h2>Kategorien</h2><div></div><form>
    <label>Kategoriename<input name="title" required maxlength="60"></label>
    <label>Übergeordnet<select name="parent"></select></label>
    <label>Monatsbudget (€)<input name="amount" inputmode="decimal" value="0" required></label>
    <button>Kategorie anlegen</button><button type="reset" hidden>Abbrechen</button>
  </form></article>`;

const [profile, account, category] = root.querySelectorAll('form');
const parent = category.elements.parent;
const balances = document.querySelector('#balances');
let editing;

async function picture(file) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const size = Math.min(image.width, image.height);
  canvas.getContext('2d').drawImage(image, (image.width-size)/2, (image.height-size)/2,
    size, size, 0, 0, 192, 192);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

function bind(form, save) {
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const name = form.elements.title.value.trim();
      if (!name) throw Error('Bitte einen Namen eingeben.');
      await save(form.elements, name);
      form.reset();
      await refresh();
    } catch (error) { alert(error.message); }
    finally { button.disabled = false; }
  };
}

bind(profile, async (fields, name) => {
  const file = fields.photo.files[0];
  const photo = file ? await picture(file) : avatar.src;
  await access(['profile'], stores => {
    stores.profile.clear();
    stores.profile.put({ name, avatar: photo });
  });
});
bind(account, (fields, name) => {
  const balance = money(fields.amount);
  return access(['accounts'], stores => stores.accounts.add({ name, balance, type: fields.kind.value }));
});
bind(category, (fields, name) => {
  const monthlyBudget = money(fields.amount);
  if (monthlyBudget < 0) throw Error('Das Budget darf nicht negativ sein.');
  const parentId = editing ? editing.parentId : JSON.parse(parent.value);
  return access(['categories'], (stores, rows) => {
    if (parentId != null && !rows.categories.some(item => item.id === parentId))
      throw Error('Übergeordnete Kategorie fehlt.');
    stores.categories.put({ ...editing, parentId, name, monthlyBudget });
  });
});

function edit(item) {
  editing = item;
  parent.disabled = !!item;
  category.querySelector('button').textContent = item ? 'Änderungen speichern' : 'Kategorie anlegen';
  category.querySelector('[type=reset]').hidden = !item;
  if (!item) return;
  category.elements.title.value = item.name;
  category.elements.amount.value = item.monthlyBudget;
  parent.value = key(item.parentId ?? null);
  category.elements.title.focus();
}
category.onreset = () => edit(null);

function row(form, item, text) {
  const line = document.createElement('div');
  const title = document.createElement('span');
  title.textContent = text;
  line.append(title);
  function action(name, handler) {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = handler;
    line.append(button);
  }
  if (form === category) action('Bearbeiten', () => edit(item));
  action('Löschen', async () => {
    if (!confirm(item.name + ' löschen?')) return;
    try {
      await remove(form === category ? 'categories' : 'accounts', item.id);
      await refresh();
    } catch (error) { alert(error.message); }
  });
  form.previousElementSibling.append(line);
}

export async function refresh() {
  const { accounts, categories, profile: [user] } = await access(['accounts', 'categories', 'profile']);
  document.querySelector('header strong').textContent = user?.name ?? 'Gast';
  avatar.src = /^data:image\/(jpeg|png|webp);base64,/.test(user?.avatar) ? user.avatar : fallback;
  profile.elements.title.value = user?.name ?? '';
  category.reset();
  for (const form of [account, category]) form.previousElementSibling.replaceChildren();
  balances.hidden = !accounts.length;
  balances.innerHTML = '<h2>Kontostände</h2>';
  for (const item of accounts) {
    const text = item.name + ' · ' + item.type + ' · ' + euro(item.balance);
    row(account, item, text);
    const line = document.createElement('p');
    line.textContent = text;
    balances.append(line);
  }
  parent.replaceChildren(new Option('Hauptkategorie', 'null'));
  for (const item of categories) {
    if (item.parentId == null) parent.add(new Option(item.name, key(item.id)));
    row(category, item, label(item, categories) + ' · ' + euro(item.monthlyBudget) + '/Monat');
  }
}
