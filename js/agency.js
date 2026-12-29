(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Services: stacking cards ----------
     Cards are position:sticky (CSS). As the next card slides up over one,
     --cover goes 0 → 1 on the covered card so it shrinks and dims slightly. */
  const stackCards = [...document.querySelectorAll('.service-card')];
  function updateStack() {
    if (reduceMotion) return;
    for (let i = 0; i < stackCards.length - 1; i++) {
      const card = stackCards[i], next = stackCards[i + 1];
      const stickTop = parseFloat(getComputedStyle(next).top) || 0;
      const h = card.offsetHeight || 1;
      const dist = next.getBoundingClientRect().top - stickTop;  // how far the next card still has to travel
      const cover = Math.min(1, Math.max(0, 1 - dist / h));
      card.style.setProperty('--cover', cover.toFixed(3));
    }
  }
  updateStack();
  window.addEventListener('scroll', updateStack, { passive: true });
  window.addEventListener('resize', updateStack);

  /* Live Calicut (IST) clock */
  const clock = document.getElementById('ist-clock');
  const tick = () => {
    clock.textContent =
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
      }).format(new Date()) + ' IST';
  };
  tick();
  setInterval(tick, 1000);
})();
