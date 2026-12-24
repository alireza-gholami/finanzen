export const planner = `
<div class="segments plan-tabs">
  <label><input type="radio" name="viewPlan" checked>Geplante Fixkosten</label>
  <label><input type="radio" name="viewPlan" value="categories">Kategorien verwalten</label>
</div>
<article id="editor">
  <h2>Neu planen</h2>
  <form>
    <div class="segments">
      <label><input name="direction" type="radio" value="-1" checked>Ausgabe</label>
      <label><input name="direction" type="radio" value="1">Einnahme</label>
    </div>
    <div class="pair">
      <label>Bezeichnung<input name="title" placeholder="z. B. Miete" required pattern=".*\\S.*"></label>
      <label>Betrag (€)<input name="amount" type="number" inputmode="decimal" min=".01" step=".01" placeholder="0,00" required></label>
    </div>
    <div class="pair">
      <label>Datum<input name="startDate" type="date" required></label>
      <label>Intervall<select name="interval">
        <option value="monatlich">Monatlich</option><option value="quartal">Quartal</option>
        <option value="halbjahr">Halbjahr</option><option value="jährlich">Jährlich</option>
        <option value="custom">Custom</option>
      </select></label>
    </div>
    <label hidden>Alle … Tage<input name="intervalDays" type="number" min="1" max="36500" disabled required></label>
    <div class="pair">
      <label>Hauptkategorie<select name="parent" required></select></label>
      <label>Unterkategorie<select name="child"></select></label>
    </div>
    <label class="bank">Konto<select name="account" required></select></label>
    <small class="hint"></small>
    <label class="budget">Budget-Modus (Soll = Ist)<input type="checkbox" role="switch" name="budgetMode"></label>
    <details>
      <summary>Zukünftige Betragsanpassungen</summary>
      <div class="changes"></div>
      <button type="button" class="link" name="add">＋ Anpassung hinzufügen</button>
    </details>
    <label>Vertragsende (optional)<input name="contractEndDate" type="date"></label>
    <output aria-live="polite"></output>
    <button class="save">Speichern</button>
    <div class="actions" hidden><button type="reset" class="link">Abbrechen</button>
      <button type="button" name="erase" class="link">Löschen</button></div>
  </form>
</article>
<article id="schedule"><h2>Geplante Fixkosten</h2><div></div></article>`;
