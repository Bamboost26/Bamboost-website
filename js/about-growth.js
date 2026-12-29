// About page: Follow the Growth (about-growth.css).
//
// One pinned scene. Scrolling moves one clock, T, from 0 to END; GSAP's
// ScrollTrigger runs the words by it, and the bamboo (js/growth-bamboo.js), its
// camera, the ground line and the chapter bar all read it. About one screen
// of scrolling to the unit. With reduced motion the chapters are a plain page,
// each with one still of the bamboo. Without WebGL a line drawing stands in.
// ?quality=high or ?quality=low in the address settles which version is drawn.
import { makeBamboo, SEED_Y, JOINTS, TALL, TAN, settle } from './growth-bamboo.js?v=10';

const html = document.documentElement;
const fg = document.querySelector('.fg');
const { gsap, ScrollTrigger } = window;
const $ = (s, el = fg) => el.querySelector(s);
const $$ = (s, el = fg) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const narrow = matchMedia('(max-width: 56rem)');
const wanted = new URLSearchParams(location.search).get('quality');
const modest = wanted ? wanted === 'low' : (navigator.hardwareConcurrency || 8) < 4 || (navigator.deviceMemory || 8) < 4;

// The bamboo's own story --------------------------------------------------------------
// t the clock; y height and d distance of the camera, turn its orbit (in
// radians: 0.07 is 4 degrees); sx, sy where the culm stands on wide screens
// (-1 to 1), nx, ny on narrow ones; top, how tall it is; root, how far the
// roots have spread; back, the soft grove behind; grove, the near one; dark,
// from paper to forest.
const END = 10.8;
const [note0, , , note3] = JOINTS.slice(2); // the four joints that carry an idea
const MACRO = 9.2;
const keys = [
  { t: 0, y: 0.95, d: 7.1, turn: -0.05, sx: 0.56, sy: 0, nx: 0.6, ny: -0.4, top: 1.2, root: 0.05 },
  { t: 0.4, y: 0.95, d: 7.1, turn: -0.04, sx: 0.56, sy: 0, nx: 0.6, ny: -0.4, top: 1.2, root: 0.05 },
  { t: 1.25, y: -1.95, d: 6.2, turn: -0.02, sx: 0.5, sy: 0, nx: 0.42, ny: 0.4, top: 1.4, root: 0.3 },
  { t: 2.2, y: -2.0, d: 5.7, turn: 0.02, sx: 0.5, sy: 0, nx: 0.42, ny: 0.4, top: 2, root: 0.62 },
  { t: 3.0, y: -2.2, d: 7.2, turn: 0.04, sx: 0.46, sy: 0, nx: 0.42, ny: 0.4, top: 2, root: 1 },
  { t: 3.85, y: -2.25, d: 7.5, turn: 0.07, sx: 0.46, sy: 0, nx: 0.42, ny: 0.4, top: 2.4, root: 1.4 },
  { t: 4.7, y: 1.5, d: 7.4, turn: 0.04, sx: 0.62, sy: 0, nx: 0.84, ny: 0, top: 5.2, root: 1.4, back: 0.5 },
  { t: 5.25, y: note0 + 0.1, d: 7.4, turn: 0.02, sx: 0.62, sy: 0, nx: 0.84, ny: 0, top: 7.6, root: 1.4, back: 1, line: 1 },
  { t: 6.65, y: note3, d: 7.4, turn: -0.04, sx: 0.62, sy: 0, nx: 0.84, ny: 0, top: 12, root: 1.4, back: 1, line: 1 },
  { t: 7.5, y: MACRO + 0.1, d: 3.3, turn: -0.06, sx: 0.86, sy: 0.04, nx: 0.96, ny: 0, top: 15.4, root: 1.4, back: 0.6 },
  { t: 8.75, y: MACRO + 0.24, d: 3.1, turn: -0.02, sx: 0.86, sy: 0.04, nx: 0.96, ny: 0, top: 16.4, root: 1.4, back: 0.6 },
  { t: 9.9, y: 6.3, d: 27, turn: 0.02, sx: 0.36, sy: 0, nx: 0.4, ny: 0, top: TALL + 4, root: 1.4, back: 1, grove: 18, dark: 1 },
  { t: END, y: 6.3, d: 25.5, turn: 0.05, sx: 0.36, sy: 0, nx: 0.4, ny: 0, top: TALL + 4, root: 1.4, back: 1, grove: TALL + 4, dark: 1 },
];
const k = {};
function scene(T, seconds, shootSize) {
  let i = 0;
  while (i < keys.length - 2 && T > keys[i + 1].t) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const raw = clamp((T - a.t) / (b.t - a.t));
  // On the climb, steady; elsewhere, easing in and out.
  const e = b.line && a.line ? raw : b.line ? raw * (0.5 + 0.5 * raw) : smooth(raw);
  for (const f of ['y', 'turn', 'top', 'root', 'grove', 'back']) k[f] = lerp(a[f] || 0, b[f] || 0, e);
  k.d = Math.exp(lerp(Math.log(a.d), Math.log(b.d), e)); // an even pull back
  if (narrow.matches) k.d *= 1.3;
  k.sx = narrow.matches ? lerp(a.nx, b.nx, e) : lerp(a.sx, b.sx, e);
  k.sy = narrow.matches ? lerp(a.ny, b.ny, e) : lerp(a.sy, b.sy, e);
  k.dark = smooth((T - 8.8) / 0.65);
  k.cover = 1 - smooth((T - 0.3) / 0.6); // the ground hides what is under it until we go down
  // The shoot pushes up as the page opens; out of sight, while we are down
  // among the roots, the culm takes its place.
  const up = 1 - (1 - clamp(seconds / 2.4)) ** 3;
  const size = shootSize * (T < 3.95 ? 1 : 0);
  k.shoot = size * up * (1 + 0.1 * smooth(T / 0.8));
  k.shootWidth = size * lerp(0.7, 1, up);
  // The culm inside it stays shorter than the shoot.
  k.top = settle(lerp(SEED_Y + 1, k.top * lerp(shootSize, 1, smooth((T - 0.9) / 0.9)), T < 1.25 ? up : 1));
  return k;
}

// In place of the 3D: a culm in a few thin lines.
function drawing() {
  const joints = [40, 190, 372, 560, 735, 890];
  let d = '';
  joints.forEach((y, i) => {
    const next = joints[i + 1] ?? 1000;
    d += `M${58 + i} ${y + 7}Q${62 + i} ${(y + next) / 2} ${57 + i} ${next - 5}M${124 - i * 0.6} ${y + 7}Q${121 - i * 0.6} ${(y + next) / 2} ${125 - i * 0.6} ${next - 5}`;
    d += `M${54 + i} ${y}Q91 ${y + 13} ${128 - i * 0.6} ${y}M${56 + i} ${y + 6}Q91 ${y + 18} ${126 - i * 0.6} ${y + 6}`;
  });
  const leaf = (x, y, a, l) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0Q${l * 0.4} ${-l * 0.13} ${l} 0Q${l * 0.4} ${l * 0.11} 0 0M0 0H${l * 0.96}"/>`;
  const box = document.createElement('div');
  box.className = 'fg-drawing';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<svg viewBox="46 0 214 1000" preserveAspectRatio="xMinYMid slice" focusable="false"><path d="${d}M126 372Q168 346 204 290M122 190Q158 168 186 118"/>${leaf(204, 290, -62, 92)}${leaf(190, 312, 14, 84)}${leaf(172, 336, 48, 96)}${leaf(186, 118, -70, 78)}${leaf(176, 136, 22, 80)}</svg>`;
  return box;
}

if (fg) {
  if (html.classList.contains('fg-live') && gsap && ScrollTrigger) start();
  else { html.classList.remove('fg-live'); stills(); }
}

// Reduced motion: each chapter with the bamboo as it ends up, held still.
function stills() {
  html.classList.add('fg-still');
  // The chapter bar steps aside at the last chapter (about-growth.css).
  const last = document.getElementById('future');
  new IntersectionObserver(([e]) => last.toggleAttribute('data-on', e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -55% 0px' }).observe(last);
  const shots = [['.fg-open', 0], ['#origin', 2.2], ['#story', 3.85], ['#philosophy', 5.9], ['#people', 8.1], ['#future', END]]
    .map(([s, T]) => ({ el: $(s), T }));
  let bamboo;
  try { bamboo = makeBamboo(document.createElement('canvas'), { compact: narrow.matches, lite: modest }); } catch { /* the drawing, then */ }
  if (!bamboo) { for (const { el } of shots) el.prepend(drawing()); return; }
  for (const shot of shots) {
    shot.canvas = document.createElement('canvas');
    shot.canvas.className = 'fg-frame';
    shot.canvas.setAttribute('aria-hidden', 'true');
    shot.el.prepend(shot.canvas);
  }
  // Phones: the picture has a band of its own, so no words lie on it.
  for (const { el, T, canvas } of shots) if (narrow.matches && T < END) el.append(canvas);
  let size = '';
  const develop = () => {
    const now = `${fg.clientWidth} ${fg.clientHeight}`;
    if (now === size) return;
    size = now;
    for (const { el, T, canvas } of shots) {
      const w = el.clientWidth;
      const h = narrow.matches ? Math.round(innerHeight * 0.56) : Math.min(el.clientHeight, innerHeight * 1.4);
      const last = keys.at(-1);
      bamboo.resize(w, h, narrow.matches, { sx: narrow.matches ? last.nx : last.sx, d: last.d * (narrow.matches ? 1.3 : 1) }, !narrow.matches);
      scene(T, 99, 1);
      if (narrow.matches) Object.assign(k, { sx: 0.3, sy: T ? 0 : 0.12, d: T > 7 && T < 9 ? k.d * 1.3 : k.d });
      bamboo.pose(k, 4);
      bamboo.draw();
      canvas.width = bamboo.canvas.width;
      canvas.height = bamboo.canvas.height;
      canvas.style.height = `${h}px`;
      canvas.getContext('2d').drawImage(bamboo.canvas, 0, 0);
    }
  };
  let later = 0;
  new ResizeObserver(() => { clearTimeout(later); later = setTimeout(develop, 120); }).observe(fg);
  develop();
}

function start() {
  gsap.registerPlugin(ScrollTrigger);
  const PACE = 0.6; // screens of scrolling to one unit of T
  fg.style.setProperty('--fg-length', `${Math.round((END * PACE + 1) * 100)}svh`);

  const stage = $('.fg-stage');
  const soil = $('.fg-soil');
  const notes = $$('.fg-note');
  const tabs = $$('.fg-nav a');

  // from, to: the chapter's share of the clock; on, off: when its words are
  // in; at: where the chapter bar takes the reader.
  const chapters = [
    { id: 'origin', from: 0, to: 2.3, on: 1.15, off: 2.25, at: 1.75 },
    { id: 'story', from: 2.3, to: 4.2, on: 2.45, off: 3.95, at: 3.0 },
    { id: 'philosophy', from: 4.2, to: 7.15, on: 4.6, off: 7.05, at: 5.3 },
    { id: 'people', from: 7.15, to: 8.95, on: 7.3, off: 8.9, at: 8.1 },
    { id: 'future', from: 8.95, to: END, on: 9.45, off: 99, at: END },
  ].map((c, i) => ({ ...c, el: document.getElementById(c.id), tab: tabs[i] }));

  // The words ---------------------------------------------------------------------
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  function words(el) {
    const out = [];
    const texts = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const node of texts) {
      const frag = document.createDocumentFragment();
      for (const bit of node.textContent.split(/(\s+)/)) {
        if (!bit.trim()) { frag.append(bit); continue; }
        const mask = document.createElement('span');
        mask.className = 'fg-w';
        const inner = document.createElement('span');
        inner.textContent = bit;
        mask.append(inner);
        frag.append(mask);
        out.push(inner);
      }
      node.replaceWith(frag);
    }
    return out;
  }
  // A chapter's words rise in, one after another, and leave upwards.
  function tell(c, rest) {
    const w = words($('.fg-h2', c.el));
    tl.to(c.el, { opacity: 1, duration: 0.02 }, c.on);
    tl.fromTo(w, { yPercent: 120 }, { yPercent: 0, duration: 0.3, stagger: 0.05, ease: 'power3.out' }, c.on);
    tl.fromTo(rest, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.28, stagger: 0.1, ease: 'power2.out' }, c.on + 0.2);
    tl.to(w, { yPercent: -120, duration: 0.22, stagger: 0.02, ease: 'power2.in' }, c.off - 0.32);
    tl.to(rest, { opacity: 0, y: -24, duration: 0.2 }, c.off - 0.3);
    tl.to(c.el, { opacity: 0, duration: 0.02 }, c.off);
  }
  const [origin, story, philosophy, people, future] = chapters;

  const open = $('.fg-open');
  const openWords = words($('.fg-title', open));
  // They come in as the scene does, after the glass (js/about-glass.js).
  const arrive = gsap.timeline({ paused: true })
    .from(openWords, { yPercent: 120, duration: 1.2, stagger: 0.12, ease: 'power4.out' }, 0.1)
    .from($$('.fg-text', open), { opacity: 0, y: 24, duration: 1, stagger: 0.15, ease: 'power2.out', clearProps: 'all' }, 0.55);
  new IntersectionObserver((seen, watcher) => { if (seen.at(-1).isIntersecting) { arrive.play(); watcher.disconnect(); } }, { rootMargin: '0px 0px -35% 0px' }).observe(fg);
  tl.fromTo(open, { opacity: 1, yPercent: 0 }, { opacity: 0, yPercent: -5, duration: 0.3, ease: 'power1.in' }, 0.3);

  tell(origin, $$('.fg-text', origin.el));

  const [before, after] = $$('.fg-beats > *');
  tell(story, [before]);
  gsap.set(after, { opacity: 0 });
  tl.to(before, { opacity: 0, y: -24, duration: 0.18 }, 3.15);
  tl.fromTo(after, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out' }, 3.28);
  tl.to(after, { opacity: 0, y: -24, duration: 0.2 }, story.off - 0.3);

  tell(philosophy, $$('.fg-text', philosophy.el));

  const portrait = $('.fg-portrait');
  tell(people, $$('.fg-text, .fg-links', people.el));
  tl.fromTo(portrait, { clipPath: 'circle(0% at 58% 50%)' }, { clipPath: 'circle(82% at 50% 50%)', duration: 0.55, ease: 'power2.inOut' }, people.on);
  tl.fromTo($('img', portrait), { scale: 1.22 }, { scale: 1, duration: 1.4, ease: 'power1.out' }, people.on);
  tl.to(portrait, { opacity: 0, y: -50, duration: 0.25 }, people.off - 0.32);

  tl.to(future.el, { opacity: 1, duration: 0.02 }, future.on);
  tl.fromTo(words($('.fg-future-a')), { yPercent: 120 }, { yPercent: 0, duration: 0.25, stagger: 0.06, ease: 'power3.out' }, future.on);
  tl.fromTo($('.fg-future-b'), { opacity: 0, scale: 0.16 }, { opacity: 1, scale: 1, duration: 0.75, ease: 'power2.inOut' }, future.on + 0.1);
  tl.fromTo($$('.fg-end > *'), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.22, stagger: 0.08 }, future.on + 0.85);
  tl.set({}, {}, END);

  const trigger = ScrollTrigger.create({ trigger: fg, start: 'top top', end: 'bottom bottom', scrub: true, animation: tl });

  // Draw ----------------------------------------------------------------------------
  let bamboo = null;
  const canvas = document.createElement('canvas');
  canvas.className = 'fg-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  soil.after(canvas);
  const noScene = () => { bamboo = null; canvas.replaceWith(drawing()); stage.classList.add('fg-flat'); };
  try { bamboo = makeBamboo(canvas, { compact: narrow.matches, lite: modest }); } catch (error) { noScene(); console.info('About: no WebGL here, so the bamboo is a drawing.', error.message); }
  canvas.addEventListener('webglcontextlost', noScene);

  let W = 0;
  let H = 0;
  let shootSize = 1;
  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    // On narrow screens the shoot stands under the story: as tall as fits.
    const tale = $('.fg-tale');
    const unit = H / (2 * keys[0].d * 1.3 * TAN); // a world unit there, in pixels
    const ground = H * (0.5 + 0.2) + keys[0].y * unit;
    shootSize = narrow.matches ? clamp((ground - open.offsetTop - tale.offsetTop - tale.offsetHeight - 16) / (2.05 * unit), 0.25, 0.8) : 1;
    const last = keys.at(-1);
    bamboo?.resize(W, H, narrow.matches, { sx: narrow.matches ? last.nx : last.sx, d: last.d * (narrow.matches ? 1.3 : 1) });
  }
  let T = trigger.progress * END;
  let last = 0;
  let seconds = 0;
  let visible = true;
  let frame = 0;
  let idle = 0;
  let moving = 0;

  // Once warmed up, a screenful of slow frames (under 40 a second) settles for
  // the simpler version.
  let since = 0;
  let count = wanted ? -1 : 0;
  let spent = 0;
  function watch(now) {
    const gap = now - since;
    since = now;
    if (count < 0 || seconds < 2.5 || gap > 250) return;
    spent += gap;
    if (++count < 90) return;
    if (spent / count > 25) { count = -1; bamboo?.ease(); } else count = spent = 0;
  }

  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) { last = 0; return; }
    frame = requestAnimationFrame(tick);
    watch(now);
    const dt = last ? Math.min(0.06, (now - last) / 1000) : 0;
    const goal = trigger.progress * END;
    const still = Math.abs(goal - T) < 0.0005;
    // At rest only the leaves stir: every other frame will do.
    if (still && idle++ % 2) return;
    last = now;
    seconds += dt;
    T = still ? goal : goal + (T - goal) * Math.exp(-dt * 11);
    render();
    // The scene trails the scroll a little, so the header (js/nav.js), which
    // reads its colours as the page scrolls, looks again until it settles.
    if (!still) moving = 12;
    if (moving && --moving % 6 === 0) dispatchEvent(new Event('scroll'));
  }
  function render() {
    scene(T, seconds, shootSize);
    // What the header reads its colour from (js/nav.js): the paper, or the
    // dark of the grove, and the ground in front of it.
    stage.style.backgroundColor = k.dark > 0.5 ? '#123b22' : '';
    stage.classList.toggle('fg-late', k.dark > 0.5);
    // As the footer comes up, the closing words fade out below the header.
    const gone = Math.round(-stage.getBoundingClientRect().top);
    future.el.style.maskImage = future.el.style.webkitMaskImage = gone > 0 ? `linear-gradient(transparent ${gone + 84}px, #000 ${gone + 150}px)` : '';
    if (!bamboo) {
      // No 3D here: the ground still rises and falls.
      soil.style.transform = `translateY(${clamp((0.5 + (k.y / (k.d * TAN)) * 0.5) * H, -2.2 * H, 1.4 * H)}px)`;
    } else {
      bamboo.pose(k, seconds);
      bamboo.draw();
      soil.style.transform = `translateY(${clamp(bamboo.project(0).y, -2.2 * H, 1.4 * H).toFixed(1)}px)`;

      // Each idea beside its joint, on the side of the words.
      const gate = smooth((T - 4.75) / 0.3) * (1 - smooth((T - 6.8) / 0.25));
      notes.forEach((note, i) => {
        const at = bamboo.project(JOINTS[2 + i]);
        const ny = (at.y / H) * 2 - 1; // -1 top, 1 bottom
        const near = narrow.matches && ny < 0.2 ? 1 - smooth((0.08 - ny) / 0.2) : ny < 0 ? 1 - smooth((-ny - 0.28) / 0.3) : 1 - smooth((ny - 0.42) / 0.26);
        const shows = gate * near;
        note.style.opacity = shows.toFixed(3);
        if (shows < 0.002) return;
        const gap = narrow.matches ? 48 : Math.max(96, W * 0.085);
        note.style.setProperty('--lead', `${gap - (narrow.matches ? 24 : 44)}px`);
        note.style.transform = `translate(${(at.x - gap - note.offsetWidth).toFixed(1)}px, ${(at.y - note.offsetHeight / 2).toFixed(1)}px)`;
      });
    }
    // The chapter bar.
    for (const c of chapters) {
      const here = T >= c.from && (T < c.to || c === future);
      c.el.toggleAttribute('data-on', T > c.on && T < c.off);
      if (here) {
        c.tab.style.setProperty('--k', Math.max(0.06, clamp((T - c.from) / (c.to - c.from))).toFixed(3));
        c.tab.setAttribute('aria-current', 'step');
      } else c.tab.removeAttribute('aria-current');
    }
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  // Going to a chapter --------------------------------------------------------------
  function go(time, instant) {
    const y = trigger.start + (trigger.end - trigger.start) * (time / END);
    if (window.lenis && !instant) window.lenis.scrollTo(y, { duration: 2.2, easing: t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) });
    else if (window.lenis) window.lenis.scrollTo(y, { immediate: true });
    else scrollTo(0, y);
  }
  const byHash = hash => chapters.find(c => `#${c.id}` === hash) || (hash === '#office' ? future : null);
  addEventListener('click', event => {
    const a = event.target.closest?.('a[href^="#"]');
    const c = a && byHash(a.getAttribute('href'));
    if (!c) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    history.replaceState(null, '', `#${c.id}`);
    go(c.at);
  }, true);
  // Reaching a link by keyboard brings its chapter round.
  for (const c of chapters) c.el.addEventListener('focusin', () => { if (T < c.on + 0.5 || T > c.off - 0.3) go(c.at, true); });

  new IntersectionObserver(seen => { visible = seen.at(-1).isIntersecting; if (visible) { if (!frame) T = trigger.progress * END; wake(); } }, { rootMargin: '0px 0px -10% 0px' }).observe(fg);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(() => { measure(); render(); }).observe(stage);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { if (e.matches) location.reload(); });
  measure();
  render();
  wake();
  document.fonts.ready.then(measure);
  const first = byHash(location.hash);
  addEventListener('load', () => { ScrollTrigger.refresh(); if (first) go(first.at, true); });
}
