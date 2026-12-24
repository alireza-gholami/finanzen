import { badge, colors } from './accounts-ui.js';
import { swipeDelete } from './swipe-delete.js';
import { groupCategories } from './plan-fields.js';
import { access, euro, key, label, money, remove } from './finance.js';
import { compareBalance } from './reconcile.js';
import { legacyButton } from './legacy-import-ui.js';
const root = document.querySelector('#settings');
const avatar = document.querySelector('header img');
const fallback = avatar.src;
root.innerHTML = `
  <article class="card"><h2>Profil</h2><form>
    <label>Name<input name="title" required maxlength="60"></label>
    <label>Profilbild<input name="photo" type="file" accept="image/*"></label>
    <button>Profil speichern</button>
  </form></article>
  <article class="card"><h2>Konten</h2><div class="accounts"></div><form>
    <label>Kontoname<input name="title" required maxlength="60"></label>
    <label>Kontoart<select name="kind"><option>Bank</option><option>Bargeld</option></select></label>
    <label>Startguthaben (€)<input name="amount" inputmode="decimal" value="0" required></label>
    <label>Kontofarbe<input type="color" name="color" value="#3178dc"></label>
    <button>Konto anlegen</button>
  </form></article>`;
document.querySelector('#planning').innerHTML = `
  <article id="plans"><h2>Fixkosten, Einnahmen & Verträge</h2><button>+ Geplant</button><div></div></article>
  <article><h2>Kategorien</h2><div></div><form>
    <label>Kategoriename<input name="title" required maxlength="60"></label>
    <label>Übergeordnet<select name="parent"></select></label>
    <button>Kategorie anlegen</button><button type="reset" hidden>Abbrechen</button>
  </form></article>`;
root.append(legacyButton(refresh));
root.closest('section').insertAdjacentHTML('beforeend', '<small style="text-align:center">Version 1.1.25</small>');
const [profile, account] = root.querySelectorAll('form');
const category = document.querySelector('#planning form'), parent = category.elements.parent;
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
  return access(['accounts'], s => s.accounts.add({ name, balance, type: fields.kind.value, color: fields.color.value }));
});
bind(category, (fields, name) => {
  const parentId = JSON.parse(parent.value);
  return access(['categories'], (stores, rows) => {
    if (parentId != null && (parentId === editing?.id ||
        !rows.categories.some(item => item.id === parentId && item.parentId == null) ||
        (editing && rows.categories.some(item => item.parentId === editing.id))))
      throw Error('Übergeordnete Kategorie fehlt.');
    stores.categories.put(editing ? { id: editing.id, parentId, name } : { parentId, name });
  });
});

function edit(item) {
  editing = item;
  for (const option of parent.options) option.disabled = !!item && option.value === key(item.id);
  category.querySelector('button').textContent = item ? 'Änderungen speichern' : 'Kategorie anlegen';
  category.querySelector('[type=reset]').hidden = !item;
  if (!item) return;
  category.elements.title.value = item.name;
  parent.value = key(item.parentId ?? null);
  category.elements.title.focus();
}
category.onreset = () => edit(null);
function row(form, item, text) {
  const line = document.createElement('div'); line.className = 'row';
  const title = document.createElement('span');
  title.textContent = text;
  line.append(title);
  const button = document.createElement('button');
  button.textContent = form === category ? 'Bearbeiten' : 'Abgleichen';
  button.onclick = form === category ? () => edit(item) : () => compareBalance(item, refresh);
  line.append(button);
  form.previousElementSibling.append(line);
  return line;
}
function wrap(line, form, item) {
  const parent = line.parentNode, next = line.nextSibling;
  parent.insertBefore(swipeDelete(line, item.name, async () => {
    await remove(form === category ? 'categories' : 'accounts', item.id);
    await refresh();
  }), next);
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
  account.elements.color.defaultValue = colors[accounts.length % colors.length];
  for (const item of accounts) {
    const text = item.name + ' · ' + item.type + ' · ' + euro(item.balance);
    const entry = row(account, item, text), picker = document.createElement('input');
    picker.type = 'color'; picker.setAttribute('aria-label', 'Farbe: ' + item.name);
    picker.value = badge(entry.firstChild, item, accounts);
    wrap(entry, account, item);
    entry.insertBefore(picker, entry.lastChild);
    picker.onchange = () => access(['accounts'], (s, rows) => {
      const current = rows.accounts.find(a => a.id === item.id);
      if (current) s.accounts.put({ ...current, color: picker.value });
    }).then(refresh).catch(error => alert(error.message));
    balances.append(Object.assign(document.createElement('p'), { textContent: text }));
  }
  parent.replaceChildren(new Option('Hauptkategorie', 'null'));
  const lines = categories.map(item => {
    if (item.parentId == null) parent.add(new Option(item.name, key(item.id)));
    return row(category, item, label(item, categories));
  });
  groupCategories(document.querySelector('#planning'));
  lines.forEach((line, i) => wrap(line, category, categories[i]));
  document.dispatchEvent(new Event('finance-update'));
}
