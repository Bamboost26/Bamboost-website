// Free SEO audit (audit.css): the one-time reveal and the form.
// The form checks all three fields before sending, then submits them to the
// same Google Form as the contact page.

const section = document.querySelector('.audit');
if (section) start();

function start() {
  const form = section.querySelector('.au-form');
  const url = form.querySelector('#audit-url');
  const email = form.querySelector('#audit-email');
  const phone = form.querySelector('#audit-phone');
  const button = form.querySelector('.au-cta');
  const status = form.querySelector('.au-status');
  const TO = 'connect@bamboost.in';

  // Reveal --------------------------------------------------------------------
  section.querySelectorAll('.au-reveal').forEach((el, i) => el.style.setProperty('--au-i', i));
  section.setAttribute('data-au-live', '');
  const io = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) {
      section.setAttribute('data-au-in', '');
      io.disconnect();
    }
  }, { threshold: 0.2 });
  io.observe(section);

  // Validation ----------------------------------------------------------------
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  // A web address, with or without http(s):// and www: a domain with at least
  // one dot and a two-letter-or-longer ending, then an optional path.
  const SITE = /^(https?:\/\/)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(:\d{2,5})?([/?#]\S*)?$/i;
  const checks = {
    url: v => (!v ? 'Please enter your business website.' : SITE.test(v) ? '' : 'Please enter a valid website address, like yourbusiness.com.'),
    email: v => (!v ? 'Please enter your email address.' : EMAIL.test(v) ? '' : 'Please enter a valid email address, like you@business.com.'),
    phone: v => {
      if (!v) return 'Please enter your phone number.';
      if (/[^0-9+()\-\s.]/.test(v) || (v.match(/\+/g) || []).length > 1 || (v.includes('+') && !v.trim().startsWith('+'))) {
        return 'Please use digits only, with an optional + country code.';
      }
      const digits = v.replace(/\D/g, '').length;
      return digits < 7 || digits > 15 ? 'Please enter a valid phone number (7 to 15 digits).' : '';
    },
  };

  function check(input, show = true) {
    const message = checks[input.name](input.value.trim());
    if (show) {
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      document.getElementById(input.getAttribute('aria-describedby')).textContent = message;
    }
    return !message;
  }

  form.noValidate = true;
  [url, email, phone].forEach(input => {
    // Quiet while typing; checked when you leave the field, and re-checked
    // as you correct it once it has been marked wrong.
    input.addEventListener('blur', () => { if (input.value.trim()) check(input); });
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') check(input);
      setStatus('');
    });
  });

  function setStatus(text, tone = '') {
    status.textContent = text;
    if (tone) status.setAttribute('data-tone', tone);
    else status.removeAttribute('data-tone');
  }

  // Sending ---------------------------------------------------------------------
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const fields = [url, email, phone];
    const wrong = fields.filter(input => !check(input));
    if (wrong.length) {
      wrong[0].focus();
      setStatus(wrong.length > 1 ? 'Please check the highlighted fields.' : 'Please check the highlighted field.', 'error');
      return;
    }
    // The contact page's Google Form: name, phone, email, business, service, message.
    const data = new FormData();
    data.append('entry.404753692', 'Homepage free SEO audit');
    data.append('entry.312593962', phone.value.trim());
    data.append('entry.1927653492', email.value.trim());
    data.append('entry.40326543', url.value.trim());
    data.append('entry.1702953462', 'SEO (Search Engine Optimization)');
    data.append('entry.1531124645', `Free SEO audit request from the homepage. Website: ${url.value.trim()}`);

    button.setAttribute('aria-busy', 'true');
    button.disabled = true;
    setStatus('Sending…');
    try {
      // Google Forms does not answer cross-origin requests; the entry is recorded all the same.
      await fetch(form.action, { method: 'POST', mode: 'no-cors', body: data });
      form.reset();
      fields.forEach(input => input.removeAttribute('aria-invalid'));
      setStatus("Thank you. We'll be in touch about your free audit shortly.");
    } catch {
      setStatus(`Sorry, that didn't send. Please try again, or email us at ${TO}.`, 'error');
    } finally {
      button.removeAttribute('aria-busy');
      button.disabled = false;
    }
  });
}
