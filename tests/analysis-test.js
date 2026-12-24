import { statistics, comparison } from '../js/analysis.js';
import { drawAnalysis } from '../js/analysis-charts.js';

const date = '2025-03-07';
const categories = [{ id:1, name:'Haus' }, { id:2, name:'Strom', parentId:1 },
  { id:3, name:'Essen' }, { id:4, name:'Reise' }];
const transactions = [-10,-30,-20,-40,100].map((amount,i) =>
  ({ date, amount, title:'Test ' + i, categoryId:[1,2,3,4,1][i] }));
const planned = [-30,-25,-40].map((amount,i) =>
  ({ id:i, amount, startDate:date, interval:'monatlich', categoryId:i+2 }));
const stats = statistics(transactions, 0, date);
const roots = comparison({ categories, transactions, planned }, stats);
const output = document.createElement('div');
drawAnalysis(output, stats, roots, categories);
if (roots[0].actual !== 4000 || roots[0].goal !== 3000 || roots[0].children.length !== 2 ||
    output.querySelectorAll('svg circle').length !== 4 || !output.querySelector('li b').textContent.includes('40') ||
    stats.top.map(t => t.amount).join() !== '-40,-30,-20' || output.querySelectorAll('.driver').length !== 3 ||
    !['expense','income','exact'].every(cls => output.querySelector('summary .' + cls)))
  throw Error('Verteilung, Rangfolge oder Ampel falsch');
const ytd = statistics(transactions, 1, date);
if (ytd.forecast <= stats.forecast || comparison({ categories, transactions, planned }, ytd)[0].goal !== 3000)
  throw Error('Jahresprognose oder YTD-Budget falsch');
