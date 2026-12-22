const button = document.querySelector<HTMLButtonElement>('#motion-button');
const demo = document.querySelector<HTMLElement>('#motion-demo');
button?.addEventListener('click', () => {
  if (!demo) return;
  demo.dataset.activated = 'true';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  demo.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(80px)' }, { transform: 'translateX(0)' }], { duration: 700, easing: 'ease-in-out' });
});
