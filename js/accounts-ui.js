export const colors = ['#3178dc', '#159565', '#ed8127', '#9256d9'];

export function badge(node, account, accounts) {
  const fallback = colors[Math.max(0, accounts.indexOf(account)) % colors.length];
  const color = /^#[\da-f]{6}$/i.test(account?.color) ? account.color : fallback;
  node.style.setProperty('--account', color);
  node.classList.add('account-mark');
  if (account) node.title = account.name;
  return color;
}

export function pagination(carousel) {
  const slides = [...carousel.children];
  if (slides.length < 2) return;
  const dots = document.createElement('div');
  dots.className = 'account-dots';
  carousel.after(dots);
  for (const slide of slides) {
    const dot = document.createElement('button');
    dot.setAttribute('aria-label', slide.querySelector('h2').textContent);
    dot.onclick = () => carousel.scrollTo({ left: slide.offsetLeft - slides[0].offsetLeft });
    dots.append(dot);
  }
  carousel.onscroll = () => {
    const step = slides[1].offsetLeft - slides[0].offsetLeft;
    const active = step ? Math.round(carousel.scrollLeft / step) : 0;
    [...dots.children].forEach((dot, i) => dot.setAttribute('aria-current', String(i === active)));
  };
  carousel.onscroll();
}
