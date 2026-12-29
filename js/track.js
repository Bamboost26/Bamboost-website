// Conversion events for Google Tag Manager (Custom Event triggers), carried
// over from the previous site: calls, WhatsApp and email clicks, plus the start
// and sending of forms that carry data-track-form.
(() => {
  const dl = window.dataLayer = window.dataLayer || [];

  const place = el => {
    const named = el.closest('[data-link-location]');
    if (named) return named.getAttribute('data-link-location');
    if (el.closest('.contact-float')) return 'float';
    if (el.closest('.site-menu')) return 'menu';
    if (el.closest('.site-header')) return 'header';
    if (el.closest('footer')) return 'footer';
    return el.closest('section[id]')?.id || 'content';
  };

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    const name = href.startsWith('tel:') ? 'click_call'
      : href.startsWith('https://wa.me/') ? 'click_whatsapp'
      : href.startsWith('mailto:') ? 'click_email' : '';
    if (name) dl.push({ event: name, link_location: place(link) });
  });

  for (const form of document.querySelectorAll('form[data-track-form]')) {
    const form_id = form.getAttribute('data-track-form');
    form.addEventListener('focusin', () => dl.push({ event: 'form_start', form_id }), { once: true });
    form.addEventListener('gform:sent', () => dl.push({ event: 'form_submit', form_id }));
  }
})();
