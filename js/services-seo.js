// Services page: the SEO panel arrives as it is scrolled to (services-seo.css).
// The list has its own start, as on phones it stands well below the title.
(() => {
  const panel = document.querySelector('.ss-panel');
  if (!panel || !('IntersectionObserver' in window)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const seen = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.removeAttribute('data-wait');
      seen.unobserve(target);
    }
  }, { rootMargin: '0px 0px -22% 0px' });
  for (const part of [panel, panel.querySelector('.ss-list')]) {
    // Already on screen: no arrival.
    if (part.getBoundingClientRect().top < innerHeight) continue;
    part.setAttribute('data-wait', '');
    seen.observe(part);
  }
})();
