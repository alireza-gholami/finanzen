import { swipeDelete } from '../js/swipe-delete.js';
import { undoBooking } from '../js/undo-booking.js';
await undoBooking(7, (_, run) => run({
  accounts: { put: a => console.assert(a.balance === 12.35) },
  transactions: { delete: id => console.assert(id === 7) }
}, { accounts: [{ id: 1, balance: 10 }], transactions: [{ id: 7, accountId: 1, amount: -2.35 }] }));
{
  const box = swipeDelete(document.createElement('div'), 'Test', () => {});
  const button = box.lastElementChild;
  console.assert(button.inert);
  box.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
  console.assert(!button.inert && box.classList.contains('revealed'));
  box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  console.assert(button.inert && !box.classList.contains('revealed'));
}
