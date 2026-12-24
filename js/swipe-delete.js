let open;

function settle(box, show) {
  box.classList.remove('dragging');
  box.style.removeProperty('--shift');
  box.classList.toggle('revealed', show);
  box.lastElementChild.inert = !show;
  open = show ? box : null;
}

document.addEventListener('pointerdown', e => {
  if (open && !open.contains(e.target)) settle(open, false);
}, true);

export function swipeDelete(content, name, remove, tag = 'div') {
  const box = document.createElement(tag), button = document.createElement('button');
  box.className = 'swipe';
  box.tabIndex = 0;
  button.className = 'swipe-delete';
  button.type = 'button';
  button.textContent = 'Löschen';
  button.inert = true;
  box.append(content, button);
  button.onclick = async () => {
    if (open !== box) return;
    settle(box, false);
    if (!confirm(name + ' löschen?')) return;
    try { await remove(); } catch (error) { alert(error.message); }
  };
  box.onkeydown = e => {
    if (e.key === 'Escape' && open === box) settle(box, false);
    if (e.target === box && ['Delete', 'ArrowLeft'].includes(e.key)) {
      if (open) settle(open, false);
      settle(box, true);
      button.focus();
    }
  };
  let start, dragging = false;
  box.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    dragging = false;
    start = e;
  };
  box.onpointermove = e => {
    if (start?.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.clientX, dy = e.clientY - start.clientY;
    if (!dragging) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      if (Math.abs(dy) >= Math.abs(dx)) { start = null; return; }
      dragging = true;
      box.setPointerCapture(e.pointerId);
      box.classList.add('dragging');
    }
    e.stopPropagation();
    const width = button.offsetWidth;
    box.style.setProperty('--shift', Math.max(-width, Math.min(0, dx - (open === box ? width : 0))) + 'px');
  };
  box.onpointerup = e => {
    if (start?.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.clientX;
    start = null;
    if (!dragging) return;
    e.stopPropagation();
    settle(box, open === box ? dx < 40 : dx <= -40);
  };
  box.onpointercancel = () => {
    start = null;
    if (dragging) settle(box, open === box);
    dragging = false;
  };
  box.ontouchend = e => { if (dragging) e.stopPropagation(); };
  box.addEventListener('click', e => {
    if (dragging && e.detail || open === box && e.target !== button) {
      e.preventDefault();
      e.stopPropagation();
      if (!dragging) settle(box, false);
      dragging = false;
    }
  }, true);
  return box;
}
