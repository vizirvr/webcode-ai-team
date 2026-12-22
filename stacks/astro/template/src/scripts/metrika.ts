type Ym = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
declare global { interface Window { ym?: Ym; } }
let started = false;
function load() {
  if (started) return;
  const id = Number(document.querySelector<HTMLElement>('[data-metrika-counter]')?.dataset.metrikaCounter);
  if (!Number.isSafeInteger(id) || id <= 0) return;
  started = true;
  const queue: Ym = (...args: unknown[]) => { (queue.a ||= []).push(args); };
  queue.l = Date.now(); window.ym ||= queue;
  const script = document.createElement('script');
  script.async = true; script.src = 'https://mc.yandex.ru/metrika/tag.js';
  script.addEventListener('error', () => { /* Analytics failure must not break the site. */ });
  document.head.append(script);
  window.ym(id, 'init', { clickmap: false, trackLinks: true, accurateTrackBounce: true, webvisor: false });
}
// The consent UI must dispatch this event only after the agreed analytics consent.
window.addEventListener('analytics:consent-granted', () => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 2500 });
  else setTimeout(load, 0);
}, { once: true });
export {};
