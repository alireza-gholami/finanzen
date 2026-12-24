import { refresh } from './settings.js';
import { today, changePlan } from './planned.js';
document.body.insertAdjacentHTML('beforeend', `
  <dialog id="plan-dialog">
    <form>
      <h2>Fixkosten</h2>
      <fieldset>
        <label>Art<select name="direction"><option value="-1">Ausgabe</option><option value="1">Einnahme</option></select></label>
        <label>Titel<input name="title" required></label>
        <label>Konto<select name="account" required></select></label>
        <label>Kategorie<select name="category" required></select></label>
        <label>Erste Fälligkeit<input type="date" name="startDate" required></label>
        <label>Intervall<select name="interval">
          <option value="monatlich">Monatlich</option><option value="quartal">Vierteljährlich</option>
          <option value="halbjahr">Halbjährlich</option><option value="jährlich">Jährlich</option>
          <option value="custom">Benutzerdefiniert</option>
        </select></label>
        <label>Alle … Tage<input type="number" min="1" max="36500" name="intervalDays" required></label>
        <label>Vertragsende (optional)<input type="date" name="contractEndDate"></label>
      </fieldset>
      <label>Betrag (€)<input type="number" name="amount" min="0.01" step="0.01" required></label>
      <output></output>
      <button name="commit">Speichern</button>
      <button name="remove" formnovalidate>Löschen</button>
      <button type="button" id="cancel-plan">Abbrechen</button>
    </form>
  </dialog>
`);
const modal = document.querySelector('#plan-dialog');
const form = modal.querySelector('form');
export function edit(data, plan = {}) {
  if (plan.id == null && (!data.accounts.length || !data.categories.length))
    return alert('Lege zuerst ein Konto und eine Kategorie an.');
  const booking = !!plan.due;
  const fields = form.elements;
  form.reset();
  form.querySelector('fieldset').disabled = booking;
  form.querySelector('fieldset').hidden = booking;
  for (const key of ['account', 'category']) {
    const rows = key === 'account' ? data.accounts : data.categories;
    fields[key].replaceChildren(...rows.map((row, i) => new Option(row.name, i, false,
      row.id === plan[key + 'Id'])));
  }
  fields.title.value = plan.title ?? '';
  fields.direction.value = plan.amount > 0 ? '1' : '-1';
  fields.amount.value = plan.amount ? Math.abs(plan.amount) : '';
  fields.startDate.value = plan.startDate ?? today();
  fields.contractEndDate.value = plan.contractEndDate ?? '';
  fields.interval.value = plan.interval ?? 'monatlich';
  fields.intervalDays.value = plan.intervalDays ?? 30;
  fields.interval.onchange = () => {
    fields.intervalDays.parentElement.hidden = fields.intervalDays.disabled = fields.interval.value !== 'custom';
  };
  fields.interval.onchange();
  form.querySelector('h2').textContent = booking ? plan.title + ' bestätigen' : 'Ausgabe oder Einnahme planen';
  fields.remove.hidden = booking || plan.id == null;
  fields.commit.textContent = booking ? 'Buchen' : 'Speichern';
  form.querySelector('output').textContent = '';
  form.onsubmit = async event => {
    event.preventDefault();
    if (fields.commit.disabled) return;
    const remove = event.submitter === fields.remove;
    if (remove && !confirm('Plan wirklich löschen?')) return;
    fields.commit.disabled = true;
    try {
      const end = fields.contractEndDate.value || null;
      const amount = fields.amount.valueAsNumber;
      const row = booking || remove ? plan : { ...plan, title: fields.title.value.trim(),
        accountId: data.accounts[fields.account.value].id, categoryId: data.categories[fields.category.value].id,
        amount: amount * Number(fields.direction.value), startDate: fields.startDate.value, interval: fields.interval.value,
        intervalDays: fields.intervalDays.valueAsNumber, contractEndDate: end,
        reminderMuted: end === plan.contractEndDate && !!plan.reminderMuted,
        remindDate: end === plan.contractEndDate ? plan.remindDate : null };
      await changePlan(row, remove ? 'delete' : booking ? 'book' : 'save', amount);
      modal.close();
      await refresh();
    } catch (error) { form.querySelector('output').textContent = error.message; }
    finally { fields.commit.disabled = false; }
  };
  modal.showModal();
}

