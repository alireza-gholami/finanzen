export function groupCategories(root) {
  const list = root.querySelector('article:has(form [name=parent]):not(#editor) > div');
  if (!list?.querySelector(':scope > .row')) return;
  const groups = new Map();
  for (const row of list.querySelectorAll(':scope > .row')) {
    const label = row.querySelector('span');
    const [parent, ...child] = label.textContent.split(' › ');
    if (!groups.has(parent)) groups.set(parent, document.createElement('fieldset'));
    const card = groups.get(parent);
    card.className = 'category-card';
    if (child.length) {
      label.textContent = child.join(' › ');
      row.classList.add('subcategory');
    }
    card.append(row);
  }
  const names = [...groups.keys()].sort((a,b) => a.localeCompare(b, 'de'));
  for (const name of names) {
    const card = groups.get(name);
    card.append(...[...card.children].sort((a,b) =>
      Number(a.matches('.subcategory')) - Number(b.matches('.subcategory')) ||
      a.firstElementChild.textContent.localeCompare(b.firstElementChild.textContent, 'de')));
    list.append(card);
  }
}

export function updateDirection(form, accounts, categories) {
  const f = form.elements, income = f.direction.value === '1';
  const title = f.namedItem('title');
  title.placeholder = 'z. B. Gehalt, Kindergeld';
  title.parentElement.hidden = title.disabled = !income;
  f.parent.parentElement.parentElement.hidden = f.parent.disabled = income;
  f.child.disabled = income || f.child.options.length < 2;
  for (const field of [f.budgetMode, f.contractEndDate])
    field.parentElement.hidden = field.disabled = income;
  f.account.parentElement.firstChild.textContent = income ? 'Ziel-Konto' : 'Konto';
  form.querySelector('.hint').textContent = !accounts.length ? 'Bitte zuerst unter Einstellungen ein Konto anlegen.'
    : !income && !categories.length ? 'Bitte zuerst eine Hauptkategorie anlegen.' : '';
}
