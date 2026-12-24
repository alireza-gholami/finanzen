export const sample = '{"transactions":[{"mainCategoryName":"Freizeit & Lifestyle","isPlanned":false,"isRecurring":false,"linkedAccount":{"bankName":"Agata Sparkasse","isShared":false,"hexColor":"#AF52DE","group":"Einzelkonto","id":"F67696C1-6BC8-47B4-95D1-8F37BB82BD76","currentBalance":-240.67999999999998,"isVisibleOnDashboard":true},"plannedAmount":45,"category":"Ausgehen","isManuallyEdited":false,"id":"4077250A-8D05-43B7-8869-8E5E208D1FE3","title":"Vatertag Essen","date":"2026-05-14T19:05:26Z","type":"Ausgabe","isVariable":false,"amount":45},{"mainCategoryName":"Wohnen","isPlanned":false,"isRecurring":true,"linkedAccount":{"bankName":"Alireza Sparkasse","currentBalance":1107.9800000000005,"group":"Einzelkonto","hexColor":"#5AC8FA","isShared":false,"id":"20C13DFC-D60C-42BF-82D8-7D9138D646AA","isVisibleOnDashboard":true},"plannedAmount":79.19,"category":"Grundsteuer","isManuallyEdited":false,"id":"9272055D-A335-464E-A68B-B874F78FEE3F","title":"Grundsteuer","date":"2026-05-14T22:00:00Z","type":"Ausgabe","isVariable":false,"amount":79.19}],"templates":[{"endDate":"2027-02-15T05:37:00Z","type":"Ausgabe","startMonth":2,"amount":79.19,"dayOfMonth":15,"category":"Grundsteuer","title":"Grundsteuer","id":"594EFE06-8400-4C1C-A748-6623B4150B77","isReminderDismissed":true,"mainCategoryName":"Wohnen","interval":"Vierteljährlich"}]}';

export async function verify([a,b],save,json,data,read,check) {
  const r = a.rows[0], t = JSON.parse(json).transactions[0];
  check(a.title === t.title && a.name === t.title && a.accountId === 2 && a.categoryId === 3);
  check(r.legacyId === t.id && r.date === '2026-05-14' && r.amount === -45 && r.plannedAmount === -45);
  check(!r.isPlanned && !r.isRecurring && !r.isVariable && !r.isManuallyEdited && r.diffToPlanned === null);
  check(b.rows[0].date === '2026-05-15' && b.rows[0].diffToPlanned === 0 && b.rows[0].isRecurring);
  check(b.plan.interval === 'quartal' && b.plan.startDate === '2026-08-15' && b.plan.amount === -79.19);
  check(b.plan.contractEndDate === '2027-02-15' && b.plan.reminderMuted && b.plan.remindDate === null);
  check(b.plan.legacyTemplateId === b.rows[0].recurringTemplateId);
  b.accountId = b.categoryId = 1;
  const {suggestPlan} = await import('../js/legacy-import.js');
  suggestPlan(b,data.planned);
  check(b.planId === 2 && await save([a,b]) === 2 && await save([a,b]) === 0);
  const result = await read();
  check(result.planned.length === 2 && result.accounts[1].balance === 10);
  check(result.transactions.some(x => x.plannedId === 2 && x.amount === -79.19 && x.receipt === null));
  check(result.merchants.some(m => m.name === t.title && m.defaultCategoryId === 3 && m.count === 1));
}
