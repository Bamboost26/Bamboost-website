// The hero on the service pages (tools/build-service-hero.js writes it).
//
// The query types itself in. Then, as the page scrolls: the title shrinks to
// the top, results build under the search bar, "Your business" climbs from 9
// to 1, and the result fills the screen in green with the title, the line and the buttons inside.
//
// Everything is drawn from one number, the scroll's progress, so it runs
// backwards the same way. Only transforms and opacity change while scrolling;
// sizes are read once, and again when the window changes. The stage is held by
// position: sticky (service-hero.css). Without this, or with reduced motion,
// the finished hero is simply there.
(() => {
  const root = document.documentElement;
  const hero = document.querySelector('[data-service-hero]');
  const { gsap, ScrollTrigger } = window;
  if (!hero || !root.classList.contains('sh-live')) return;
  if (!gsap || !ScrollTrigger) { root.classList.remove('sh-live'); return; }
  gsap.registerPlugin(ScrollTrigger);

  const $ = s => hero.querySelector(s);
  const $$ = s => [...hero.querySelectorAll(s)];
  const clamp = (n, a = 0, b = 1) => Math.min(Math.max(n, a), b);
  const part = (p, from, to) => clamp((p - from) / (to - from));
  const inOut = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const out = t => 1 - (1 - t) ** 3;
  const lerp = (a, b, t) => a + (b - a) * t;

  const stage = $('.sh-stage');
  const title = $('h1.sh-title');
  const bar = $('.sh-search');
  const results = $('.sh-results');
  const list = $('.sh-list');
  const [you, ...others] = $$('.sh-row');
  const count = $('[data-count]');
  const counter = $('.sh-count');
  const note = $('.sh-note');
  const map = $('.sh-map');
  const pin = $('[data-pin]');
  const fill = $('.sh-fill');
  const final = $('.sh-final');
  const lines = $$('.sh-final > * > span');
  const cue = $('.sh-cue');
  const header = document.getElementById('top-bar');
  const phone = matchMedia('(max-width: 56rem)');

  // Where things are ------------------------------------------------------------------
  const at = {};
  const yIn = el => { let y = 0; for (let n = el; n && n !== stage; n = n.offsetParent) y += n.offsetTop; return y; };
  const xIn = el => { let x = 0; for (let n = el; n && n !== stage; n = n.offsetParent) x += n.offsetLeft; return x; };
  function measure() {
    const small = phone.matches;
    const H = stage.offsetHeight;
    const W = stage.offsetWidth;
    const titleSize = parseFloat(getComputedStyle(title).fontSize);
    at.scale = (small ? 27 : 40) / titleSize;
    at.title0 = yIn(title);
    at.bar0 = yIn(bar);
    at.title1 = (header ? header.offsetHeight : 80) + (small ? 6 : 4);
    at.bar1 = at.title1 + title.offsetHeight * at.scale + (small ? 12 : 16);
    const top = at.bar1 + bar.offsetHeight + (small ? 12 : 14);
    results.style.setProperty('--top', `${Math.round(top)}px`);
    const above = list.offsetTop; // the note, and on phones the map
    const room = H - top - above - (small ? 76 : 28);
    at.seen = clamp(Math.floor(room / (small ? (map ? 74 : 88) : 56)), 3, small ? 5 : 9);
    at.row = Math.min(Math.floor(room / at.seen), small ? 118 : 78);
    results.style.setProperty('--row', `${at.row}px`);
    results.style.setProperty('--seen', at.seen);
    // Centred to begin with. Beside the map, the title and the bar end over the
    // list on the left; everywhere else they stay in the middle.
    const aside = map && !small;
    at.titleX = (aside ? results.offsetLeft : (W - title.offsetWidth * at.scale) / 2) - xIn(title);
    at.barX = aside ? results.offsetLeft - xIn(bar) : 0;
    at.fill = { x: results.offsetLeft, y: top + above, w: list.offsetWidth / W, h: at.row / H };
  }

  // The scene at a given progress --------------------------------------------------------
  const CLIMB = [0.3, 0.74];
  const places = others.length;
  let shownCount;
  let covered = false;
  function draw(p) {
    // The title and the bar go up.
    const go = inOut(part(p, 0.01, 0.2));
    title.style.transform = `translate3d(${lerp(0, at.titleX, go)}px,${lerp(0, at.title1 - at.title0, go)}px,0) scale(${lerp(1, at.scale, go)})`;
    bar.style.transform = `translate3d(${lerp(0, at.barX, go)}px,${lerp(0, at.bar1 - at.bar0, go)}px,0)`;
    cue.style.opacity = 1 - part(p, 0, 0.04);

    // The climb: each rival steps down one place as you pass it.
    const climbed = part(p, ...CLIMB) * places;
    const step = i => inOut(part(climbed - i, 0.12, 0.88)); // i: 0 is the rival just above
    let mine = places;
    others.forEach((row, k) => {
      const down = step(places - 1 - k);
      mine -= down;
      row._slot = k + down;
    });
    const shift = Math.max(0, mine - (at.seen - 1)); // on small screens the list follows you
    const place = (row, slot, i) => {
      const come = out(part(p, 0.14 + i * 0.012, 0.24 + i * 0.012));
      row.style.transform = `translate3d(0,${(slot - shift) * at.row + (1 - come) * 36}px,0)`;
      row.style.opacity = come;
    };
    others.forEach((row, k) => place(row, row._slot, clamp(k - (places + 1 - at.seen), 0, 8)));
    place(you, mine, at.seen - 1);
    note.style.opacity = part(p, 0.14, 0.2);
    counter.style.opacity = part(p, 0.22, 0.28);
    const now = Math.round(mine) + 1;
    if (now !== shownCount) { shownCount = now; count.textContent = now; you.toggleAttribute('data-first', now === 1); }
    if (map) {
      map.style.opacity = part(p, 0.16, 0.26);
      pin.style.transform = `scale(${lerp(0.5, 1, 1 - mine / places)})`;
    }

    // The result fills the screen.
    const open = inOut(part(p, 0.78, 0.91));
    fill.style.opacity = part(p, 0.765, 0.79);
    fill.style.transform = `translate3d(${lerp(at.fill.x, 0, open)}px,${lerp(at.fill.y, 0, open)}px,0) scale(${lerp(at.fill.w, 1, open)},${lerp(at.fill.h, 1, open)})`;
    lines.forEach((el, i) => { el.style.transform = `translate3d(0,${115 * (1 - out(part(p, 0.865 + i * 0.025, 0.945 + i * 0.025)))}%,0)`; });
    final.toggleAttribute('data-on', p > 0.9);
    // The header reads its colour when the page scrolls (js/nav.js); the green
    // can arrive a moment after the last scroll, so it is asked to look again.
    const under = p > 0.765 && lerp(at.fill.y, 0, open) < (header ? header.offsetHeight / 2 : 40);
    if (under !== covered) {
      covered = under;
      [60, 260].forEach(ms => setTimeout(() => dispatchEvent(new Event('scroll')), ms));
    }
  }

  // Scrolling ------------------------------------------------------------------------------
  const state = { p: 0 };
  const render = () => draw(state.p);
  const run = gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: render,
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onRefresh: () => { measure(); render(); },
      // While the stage is held nothing passes under the header, so it needs
      // no band of its own.
      onUpdate: self => root.toggleAttribute('data-sh-held', self.progress < 1),
    },
  });
  root.setAttribute('data-sh-held', '');
  measure();
  render();
  document.fonts?.ready.then(() => { measure(); render(); });

  // A keyboard reader who reaches the buttons is taken to them.
  final.addEventListener('focusin', () => {
    const { progress, end } = run.scrollTrigger;
    if (progress > 0.97) return;
    if (window.lenis) window.lenis.scrollTo(end, { immediate: true, force: true });
    else scrollTo(0, end);
    run.scrollTrigger.update();
    run.progress(1);
  });

  // The query types itself in ------------------------------------------------------------------
  const field = $('.sh-q');
  const query = field.textContent;
  if (scrollY < 80) {
    field.textContent = '';
    field.dataset.typing = '';
    let typed = 0;
    const type = () => {
      field.textContent = query.slice(0, ++typed);
      if (typed < query.length) setTimeout(type, 1200 / query.length);
      else setTimeout(() => delete field.dataset.typing, 4000);
    };
    setTimeout(type, 700);
  }
  field.dataset.ready = '';

  // Reduced motion turned on, or a phone turned on its side (too short for the
  // scene), while the page is open.
  let ended = false;
  matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 30rem)').addEventListener('change', event => {
    if (event.matches || ended) return;
    ended = true;
    run.scrollTrigger.kill();
    run.kill();
    root.classList.remove('sh-live');
    root.removeAttribute('data-sh-held');
    [title, bar, note, counter, fill, cue, you, map, pin, ...others, ...lines].forEach(el => el?.removeAttribute('style'));
    count.textContent = 1;
    field.textContent = query;
  });
})();
