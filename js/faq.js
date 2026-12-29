// FAQs (faq.css): an accordion with one answer open at a time (the first to
// begin with), and a short staggered entrance as the section comes into
// view. The answers are always in the page; closing one only folds it.

const section = document.querySelector('.faq');
if (section) start();

function start() {
  const items = [...section.querySelectorAll('.fq-item')];
  const buttons = items.map(item => item.querySelector('.fq-button'));
  const box = section.querySelector('.fq-box');

  // The header turns light while the green panel is behind it, and stays
  // dark over the off-white around it (js/seo-transition.js asks).
  section.chromeLevel = () => {
    const header = document.querySelector('.site-header');
    const middle = header ? header.offsetHeight / 2 : 40;
    const r = box.getBoundingClientRect();
    return r.top <= middle && r.bottom > middle ? 1 : 0;
  };

  function open(index) {
    items.forEach((item, i) => {
      const on = i === index;
      item.toggleAttribute('data-open', on);
      buttons[i].setAttribute('aria-expanded', on ? 'true' : 'false');
    });
  }

  buttons.forEach((button, i) => {
    button.addEventListener('click', () => {
      // A second click closes it again.
      open(items[i].hasAttribute('data-open') ? -1 : i);
    });
    // Up and down move between questions; Home and End go to the ends.
    button.addEventListener('keydown', event => {
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      buttons[(to + buttons.length) % buttons.length].focus();
    });
  });

  section.querySelectorAll('.fq-in').forEach((el, i) => el.style.setProperty('--fq-i', i));
  section.setAttribute('data-fq-live', '');
  open(0);

  const io = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) {
      section.setAttribute('data-fq-in', '');
      io.disconnect();
    }
  }, { threshold: 0.15 });
  io.observe(section);
}
