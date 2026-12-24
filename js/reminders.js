import { changePlan, shift, today } from './planned.js';

const dismissed = new Set();

export function reminders(root, plans, date = today()) {
  root.replaceChildren();
  const badge = root.closest('#notices') && document.querySelector('#bell span');
  for (const plan of plans) {
    const { id, contractEndDate: end, reminderMuted, remindDate } = plan;
    if (!end || end < date || reminderMuted || dismissed.has(id) ||
        remindDate > date || shift(end, -3) > date) continue;
    const banner = document.createElement('article');
    const title = document.createElement('h2');
    title.textContent = plan.title + ' endet am ' + end.split('-').reverse().join('.');
    banner.append(title);
    for (const [action, label] of [['close', 'Schließen'], ['later', 'In 4 Wochen erinnern'],
      ['mute', 'Aussetzen']]) {
      const button = document.createElement('button');
      button.textContent = label;
      button.onclick = async () => {
        try {
          if (action === 'close') dismissed.add(id);
          else await changePlan(plan, action);
          banner.remove();
          if (badge) badge.textContent = root.childElementCount || '';
        } catch (error) { title.textContent = error.message; }
      };
      banner.append(button);
    }
    root.append(banner);
  }
  if (badge) badge.textContent = root.childElementCount || '';
}
