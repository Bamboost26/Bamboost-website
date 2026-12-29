// The footer of every page (footer.css). Its motion comes from where the page
// is scrolled, so it plays the same both ways: the Bamboost wordmark rises
// from below and the columns follow one after another, and the reveal always
// finishes as the page does. With reduced motion everything is in place.

const footer = document.querySelector('.cl-footer');
if (footer) start();

function start() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mark = footer.querySelector('.cl-mark-img');
  const rises = [...footer.querySelectorAll('.cl-rise')];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  let queued = false;

  function render() {
    queued = false;
    if (reduce.matches) return;
    const vh = innerHeight;
    // f runs from 0 (footer top at the screen's bottom) to end (the page's end).
    const f = (vh - footer.getBoundingClientRect().top) / vh;
    const end = Math.max(0.5, Math.min(footer.offsetHeight, vh) / vh);
    const markIn = smooth((f - end * 0.2) / (end * 0.75));
    mark.style.transform = `translate3d(0, ${((1 - markIn) * 75).toFixed(1)}%, 0)`;
    mark.style.opacity = (0.2 + 0.8 * markIn).toFixed(3);
    rises.forEach((el, i) => {
      const r = smooth((f - end * (0.1 + i * 0.07)) / (end * 0.4));
      el.style.transform = `translate3d(0, ${((1 - r) * 28).toFixed(1)}px, 0)`;
      el.style.opacity = r.toFixed(3);
    });
  }

  function apply() {
    footer.toggleAttribute('data-live', !reduce.matches);
    if (reduce.matches) [mark, ...rises].forEach(el => { el.style.transform = ''; el.style.opacity = ''; });
    else render();
  }

  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  // The page above can change height (pictures, opened questions).
  new ResizeObserver(queue).observe(document.body);
  reduce.addEventListener('change', apply);
  apply();
}
