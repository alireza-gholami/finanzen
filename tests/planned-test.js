import { pending } from '../js/planned.js';
const categories = [{ id: 2 }];
const planned = [{ id: 1, categoryId: 2, amount: -20, startDate: '2026-01-31',
  interval: 'monatlich', budgetMode: true, contractEndDate: '2026-04-30',
  adjustments: [{ date: '2026-02-28', amount: 35 }] }];
const transactions = [{ plannedId: 1, date: '2026-03-31', amount: -40 }];
const rows = pending({ planned, categories, transactions }, '2026-03-31');
if (rows.map(p => p.amount).join() !== '-20,-35,-35' || categories[0].monthlyBudget !== 40)
  throw new Error('Betragsanpassung oder Budget-Modus fehlerhaft');
