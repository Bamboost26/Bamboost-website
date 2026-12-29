// Types the search into the bar in a service page's hero, like the homepage's
// (js/recognition.js). Without this, or with reduced motion, it is simply there.
(() => {
  const field = document.querySelector('.sp-q');
  if (!field || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  const words = field.textContent;
  let typed = 0;
  field.textContent = '';
  field.dataset.typing = '';
  const type = () => {
    field.textContent = words.slice(0, ++typed);
    if (typed < words.length) setTimeout(type, 65);
    else setTimeout(() => delete field.dataset.typing, 2200);
  };
  setTimeout(type, 800);
})();
