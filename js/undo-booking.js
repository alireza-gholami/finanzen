export async function undoBooking(id, run) {
  await run(['transactions', 'accounts'], (stores, rows) => {
    const booking = rows.transactions.find(t => t.id === id);
    if (!booking) return;
    const account = rows.accounts.find(a => a.id === booking.accountId);
    if (!account) throw Error('Konto fehlt.');
    const balance = (Math.round(account.balance * 100) - Math.round(booking.amount * 100)) / 100;
    stores.accounts.put({ ...account, balance });
    stores.transactions.delete(id);
  });
}
