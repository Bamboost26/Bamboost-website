// Inner pages (inner.css): blocks rise in as they reach the screen, and the
// contact form sends to the same Google Form as bamboost.in, then thanks the
// visitor in place.
(() => {
  const root = document.documentElement;

  // Once the page moves, a band of paper settles behind the header
  // (inner.css), so the header never sits on top of text.
  const scrolled = () => root.toggleAttribute('data-ip-scrolled', scrollY > 16);
  addEventListener('scroll', scrolled, { passive: true });
  scrolled();

  // Arrival --------------------------------------------------------------------
  const motion = matchMedia('(prefers-reduced-motion: no-preference)').matches;
  if (motion && 'IntersectionObserver' in window) {
    root.classList.add('ip-js');
    const blocks = document.querySelectorAll('.ip-sec .ip-head, .ip-sec .ip-body > *, .ip-cta-inner, .ip-prose > :is(h2, .ip-table, .ip-card, figure)');
    const seen = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-in', '');
        seen.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    blocks.forEach(el => {
      // Already on screen: no arrival.
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('ip-rise');
      seen.observe(el);
    });
  }

  // The contact form -----------------------------------------------------------------
  for (const form of document.querySelectorAll('form[data-gform]')) {
    const done = form.parentElement.querySelector('.ip-form-done');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      // A form with its own label says where the enquiry came from.
      const note = form.getAttribute('data-gform-note');
      if (note) data.set('entry.1531124645', `${note} ${data.get('entry.1531124645') || ''}`.trim());
      form.setAttribute('data-sending', '');
      try {
        // Google Forms does not answer cross-origin requests; the entry is
        // recorded all the same.
        await fetch(form.action, { method: 'POST', mode: 'no-cors', body: data });
        form.dispatchEvent(new CustomEvent('gform:sent'));
        form.reset();
        if (done) { done.hidden = false; done.focus?.(); }
      } catch {
        form.submit();
      } finally {
        form.removeAttribute('data-sending');
      }
    });
  }
})();
