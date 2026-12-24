const results = document.querySelector('#results');
let failed = 0;
async function test(name, fn) {
  const item = document.createElement('li');
  results.append(item);
  try { await fn(); item.textContent = '✓ ' + name; }
  catch (error) {
    failed++;
    item.textContent = '✗ ' + name + ': ' + error.message;
  }
}
