export async function compress(file) {
  if (!file) return null;
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(800, image.width);
    canvas.height = Math.max(1, Math.round(image.height * canvas.width / image.width));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = canvas.toDataURL('image/jpeg', 0.6);
    if (!jpeg.startsWith('data:image/jpeg;base64,')) throw Error('Beleg zu groß.');
    return jpeg;
  } finally { image.close(); }
}

export function attachReceipt(parent, receipt) {
  if (typeof receipt !== 'string' || !receipt.startsWith('data:image/jpeg;base64,')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '📷';
  button.setAttribute('aria-label', 'Beleg anzeigen');
  button.style.cssText = 'width:auto;padding:4px;background:transparent';
  button.onclick = () => {
    const viewer = document.createElement('dialog');
    viewer.style.cssText = 'margin:auto;inset:0;width:100%;height:100%;max-width:none;max-height:none;background:#111;border:0;padding:0';
    viewer.innerHTML = '<img alt="Kassenbon" style="width:100%;height:100%;object-fit:contain"><button style="position:absolute;top:1rem;right:1rem;width:auto">Schließen</button>';
    viewer.querySelector('img').src = receipt;
    viewer.onclick = () => viewer.close();
    viewer.onclose = () => viewer.remove();
    document.body.append(viewer);
    viewer.showModal();
  };
  parent.append(button);
}
