// The About page (about-film.css). Everything is read from where the page is
// scrolled, once per animation frame, so it plays the same forwards and back
// and stays in step with Lenis (js/smooth-scroll.js).
//
//   hero      the camera drifts down slower than the page (it has already
//             settled in from a slow zoom, in CSS)
//   pictures  open from a slit at the bottom as they reach the screen, the
//             photo easing back inside; full-bleed ones drift slower
//   blocks    settle in as they reach the screen
//   beliefs   the stage holds; each principle crossfades in over its
//             close-up, its line rising out of a mask
//   closing   the camera settles, "Good things grow together." rises
//
// With reduced motion nothing is marked live and the page is simply laid out.
(() => {
  const root = document.documentElement;
  const page = document.querySelector('.ab');
  if (!page || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  root.setAttribute('data-ab-live', '');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
  const set = (el, name, value) => el.style.setProperty(name, value);
  const onScreen = (r, vh) => r.bottom > -vh * 0.2 && r.top < vh * 1.2;

  // Hero: the photo drifts at a third of the page's speed.
  const hero = page.querySelector('.ab-hero');
  const heroMedia = hero.querySelector('.ab-hero-media');
  function renderHero(vh) {
    const r = hero.getBoundingClientRect();
    if (r.bottom < 0) return;
    set(heroMedia, '--hy', `${(-r.top * 0.33).toFixed(1)}px`);
  }

  // Pictures in the spreads.
  const pics = [...page.querySelectorAll('.ab-pic')].map(el => ({ el, last: '' }));
  function renderPics(vh) {
    pics.forEach(p => {
      const r = p.el.getBoundingClientRect();
      if (!onScreen(r, vh)) return;
      const open = smooth((vh * 0.98 - r.top) / (vh * 0.55)).toFixed(3);
      const drift = ((r.top + r.height / 2 - vh / 2) * -0.06).toFixed(1);
      const key = open + drift;
      if (key === p.last) return;
      p.last = key;
      set(p.el, '--r', open);
      set(p.el, '--py', `${drift}px`);
    });
  }

  // Full-bleed photographs that drift slower than the page.
  const pars = [...page.querySelectorAll('.ab-par')];
  function renderPars(vh) {
    pars.forEach(el => {
      const r = el.getBoundingClientRect();
      if (!onScreen(r, vh)) return;
      set(el, '--py', `${((r.top + r.height / 2 - vh / 2) * -0.12).toFixed(1)}px`);
    });
  }

  // Blocks of type.
  const ins = [...page.querySelectorAll('.ab-in')].map(el => ({ el, last: '' }));
  function renderIns(vh) {
    ins.forEach(item => {
      const r = item.el.getBoundingClientRect();
      const v = smooth((vh * 0.95 - r.top) / (vh * 0.3)).toFixed(3);
      if (v === item.last) return;
      item.last = v;
      set(item.el, '--in', v);
    });
  }

  // Beliefs: four stages over the held screen.
  const believe = page.querySelector('.ab-believe');
  const beliefs = [...believe.querySelectorAll('.ab-belief')];
  const bars = [...believe.querySelectorAll('.ab-progress span')];
  function renderBelieve(vh) {
    const r = believe.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    const n = beliefs.length;
    const u = clamp(-r.top / Math.max(1, r.height - vh)) * n; // 0 to 4
    beliefs.forEach((li, k) => {
      // The first is already there as the section arrives; the last stays.
      const enter = k === 0 ? smooth((vh - r.top) / (vh * 0.6)) : smooth((u - k + 0.35) / 0.45);
      const leave = k === n - 1 ? 0 : smooth((u - k - 0.75) / 0.4);
      const o = enter * (1 - leave);
      const textIn = k === 0 ? smooth((vh * 0.5 - r.top) / (vh * 0.4)) : smooth((u - k + 0.1) / 0.3);
      const textOut = k === n - 1 ? 0 : smooth((u - k - 0.7) / 0.2);
      set(li, '--o', o.toFixed(3));
      set(li, '--z', clamp(u - k + 0.5, 0, 1.5).toFixed(3));
      set(li, '--ty', `${((1 - textIn) * 105 - textOut * 105).toFixed(1)}%`);
      set(li, '--to', (textIn * (1 - textOut)).toFixed(3));
      set(li, '--v', textIn * (1 - textOut) > 0.001 ? 'visible' : 'hidden');
      li.style.zIndex = String(k);
    });
    bars.forEach((bar, k) => set(bar, '--f', clamp(u - k).toFixed(3)));
  }

  // Closing.
  const close = page.querySelector('.ab-close');
  const closeLines = [...close.querySelectorAll('.ab-close-title .ab-line')];
  const closeMedia = close.querySelector('.ab-close-media');
  function renderClose(vh) {
    const r = close.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    const s = clamp((vh - r.top) / vh); // 0 as it arrives, 1 once it fills the screen
    set(closeMedia, '--cz', (1.16 - 0.12 * smooth(s)).toFixed(4));
    closeLines.forEach((line, i) => set(line, '--ty', `${((1 - smooth((s - 0.45 - i * 0.12) / 0.3)) * 105).toFixed(1)}%`));
    set(close, '--ca', smooth((s - 0.8) / 0.2).toFixed(3));
  }

  let queued = false;
  function render() {
    queued = false;
    const vh = innerHeight;
    renderHero(vh);
    renderPics(vh);
    renderPars(vh);
    renderIns(vh);
    renderBelieve(vh);
    renderClose(vh);
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  addEventListener('load', queue);
  render();
})();
