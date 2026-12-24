import { access, euro, label } from './finance.js';
import { parseLegacy, saveLegacy } from './legacy-import.js';

export function legacyButton(refresh) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Alte App-Daten (2026) importieren';
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  button.onclick = () => file.click();
  file.onchange = async () => {
    if (!file.files.length) return;
    button.disabled = true;
    try {
      const data = await access(['accounts','categories','merchants']);
      preview(parseLegacy(await file.files[0].text(),data),data,refresh);
    } catch (e) { alert(e instanceof SyntaxError ? 'Ungültige JSON-Datei.' : e.message); }
    finally { file.value = ''; button.disabled = false; }
  };
  return button;
}

export function preview(groups,{accounts,categories},refresh) {
  const dialog = document.createElement('dialog');
  dialog.style.cssText = 'width:min(94vw,42rem);max-height:88dvh;overflow:auto;overflow-wrap:anywhere';
  dialog.innerHTML = `<form><h2>Import prüfen · 2026</h2><strong></strong>
    <p>Zuordnungen gelten für alle Buchungen der jeweiligen Gruppe.
    Vorhandene Buchungen werden übersprungen. Kontostände bleiben unverändert.</p>
    <div></div><p role="alert"></p><button type="button">Abbrechen</button>
    <button type="submit">Alle bestätigen &amp; importieren</button></form>`;
  const form = dialog.querySelector('form');
  form.querySelector('strong').textContent = groups.reduce((n,g) => n+g.rows.length,0)
    + ' Buchungen · ' + groups.filter(g => g.plan).length + ' Fixkostenvorschläge';
  for (const g of groups) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `<strong></strong><p></p><details><summary></summary><ul></ul></details>
      <label>Konto<select required></select></label>
      <label>Kategorie / Unterkategorie<select required></select></label>`;
    card.querySelector('strong').textContent = g.title + ' · ' + g.rows.length + '×';
    card.querySelector('p').textContent = g.source;
    const sample = g.rows.map(r => r.date.split('-').reverse().join('.') + ' · ' + euro(r.amount));
    card.querySelector('summary').textContent = sample[0] + (sample.length > 1 ? ' · Alle anzeigen' : '');
    if (sample.length === 1) card.querySelector('summary').style.listStyle = 'none';
    for (const text of sample) {
      const line = document.createElement('li');
      line.textContent = text;
      card.querySelector('ul').append(line);
    }
    const [account,category] = card.querySelectorAll('select');
    for (const [select,items,field] of [[account,accounts,'accountId'],[category,categories,'categoryId']]) {
      select.add(new Option('Bitte wählen',''));
      for (const item of items) {
        const text = items === accounts ? item.name : label(item,categories);
        select.add(new Option(text,JSON.stringify(item.id),false,g[field] === item.id));
      }
      select.onchange = () => { g[field] = JSON.parse(select.value || 'null'); };
    }
    if (g.plan) {
      const plan = g.plan;
      const choice = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox'; box.checked = true;
      box.onchange = () => { g.plan = box.checked ? plan : null; };
      choice.append(box,' Fixkosten · ' + plan.interval + ' ab ' + plan.startDate.split('-').reverse().join('.'));
      card.append(choice);
    }
    form.querySelector('div').append(card);
  }
  const [cancel,submit] = form.querySelectorAll('button');
  cancel.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.oncancel = e => { if (submit.disabled) e.preventDefault(); };
  form.onsubmit = async e => {
    e.preventDefault();
    if (submit.disabled) return;
    cancel.disabled = submit.disabled = true;
    try {
      const count = await saveLegacy(groups);
      dialog.close();
      alert(count + ' Buchungen importiert.');
      await refresh?.();
    } catch (error) {
      form.querySelector('[role=alert]').textContent = error.message;
      cancel.disabled = submit.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
