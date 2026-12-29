// Client stories (testimonials.css): the cards on the inside of a ring.
//
// The camera stands at the ring's middle. Each card sits on the ring at its
// own angle, turned to face the camera, so the chosen card faces you straight
// on and its neighbours curve in from either side, their outer edges nearer.
// The ring's size (the camera's distance, --ts-p) is worked out for the width
// so the side cards always clear the middle one by a small gap.
//
// The ring turns to the next story on its own every 0.8s, and holds while
// the pointer or focus is on it, while it is off screen, and while the tab is
// hidden. A side card brings itself round; so do the arrow keys and a
// sideways drag. The chosen client's words show under the ring. With reduced
// motion the ring does not turn on its own and turns without animating.

const section = document.querySelector('.testimonials');
if (section) start();

function start() {
  const carousel = section.querySelector('.ts-carousel');
  const ring = section.querySelector('.ts-ring');
  // The ring needs at least 8 cards to look full, so a shorter list of clients
  // is repeated around it.
  const originals = [...ring.querySelectorAll('.ts-item')];
  while (originals.length > 1 && ring.querySelectorAll('.ts-item').length < 8) {
    originals.forEach(item => ring.append(item.cloneNode(true)));
  }
  const items = [...ring.querySelectorAll('.ts-item')];
  const cards = items.map(item => item.querySelector('.ts-card'));
  const stories = items.map(item => item.querySelector('.ts-story'));
  const now = section.querySelector('.ts-now');
  const n = items.length;
  if (n < 2) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const STEP = (24 * Math.PI) / 180; // the angle between neighbours
  const PULL = 0.14; // the chosen card comes this far towards you (of the camera distance)
  const DURATION = 650; // ms for one turn
  const EVERY = 800; // ms from one turn to the next

  section.setAttribute('data-ts-live', '');
  carousel.tabIndex = -1;

  let P = 900; // camera distance, px
  let S = 300; // px of drag per card
  let pos = 0; // where the ring is: 0 = the first card in front
  let target = 0;
  let shown = -1; // the story under the controls
  let tween = null;
  let frame = 0;

  // Size -----------------------------------------------------------------------
  // The side card's inner edge, seen on screen, for a camera distance p.
  function innerEdge(p, w) {
    const x = p * Math.sin(STEP) - (w / 2) * Math.cos(STEP);
    const z = p * (1 - Math.cos(STEP)) - (w / 2) * Math.sin(STEP);
    return (x * p) / (p - z);
  }
  function measure() {
    const w = cards[0].offsetWidth;
    const gap = Math.max(14, w * 0.08);
    const front = (w / 2) / (1 - PULL); // the chosen card's half width on screen
    let lo = w * 0.6;
    let hi = w * 12;
    for (let k = 0; k < 40; k += 1) {
      const mid = (lo + hi) / 2;
      if (innerEdge(mid, w) < front + gap) lo = mid; else hi = mid;
    }
    P = hi;
    S = Math.max(120, P * Math.tan(STEP));
    ring.style.setProperty('--ts-p', `${P.toFixed(1)}px`);
    measureStories();
    render();
  }

  // The words under the controls keep the height of the longest story, so the
  // page below does not move as they change.
  function measureStories() {
    let tallest = 0;
    stories.forEach(story => {
      const copy = story.cloneNode(true);
      copy.style.cssText = 'position:absolute;visibility:hidden;left:0;right:0;';
      now.append(copy);
      tallest = Math.max(tallest, copy.offsetHeight);
      copy.remove();
    });
    now.style.setProperty('--ts-now-h', `${Math.ceil(tallest)}px`);
  }

  // Place ------------------------------------------------------------------------
  const wrap = d => ((((d + n / 2) % n) + n) % n) - n / 2; // -n/2 .. n/2

  function render() {
    items.forEach((item, i) => {
      const d = wrap(i - pos);
      const a = Math.abs(d);
      const off = a >= 2.4;
      item.hidden = off;
      if (off) return;
      const t = d * STEP;
      const x = P * Math.sin(t);
      const z = P * (1 - Math.cos(t)) + P * PULL * Math.max(0, 1 - a);
      item.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${((-t * 180) / Math.PI).toFixed(2)}deg)`;
      item.style.zIndex = String(100 - Math.round(a * 10));
      item.style.opacity = String(Math.max(0, Math.min(1, (2.4 - a) / 0.6)).toFixed(3));
      cards[i].style.setProperty('--ts-dim', Math.min(1, a) * 0.22);
    });
    const front = ((Math.round(pos) % n) + n) % n;
    items.forEach((item, i) => {
      const isFront = i === front;
      item.toggleAttribute('data-ts-front', isFront);
      item.setAttribute('aria-hidden', String(!isFront));
    });
    if (front !== shown) tell(front);
  }

  function tell(i) {
    const first = shown < 0;
    shown = i;
    const fresh = stories[i].cloneNode(true);
    const old = now.firstElementChild;
    if (first || reduced.matches || !old) {
      now.replaceChildren(fresh);
      return;
    }
    old.classList.add('is-leaving');
    fresh.classList.add('is-entering');
    setTimeout(() => {
      if (shown !== i) return;
      now.replaceChildren(fresh);
      requestAnimationFrame(() => requestAnimationFrame(() => fresh.classList.remove('is-entering')));
    }, 150);
  }

  // Turning ---------------------------------------------------------------------
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  function go(to) {
    target = to;
    if (reduced.matches) {
      pos = to;
      tween = null;
      render();
      return;
    }
    tween = { from: pos, to, t0: performance.now() };
    if (!frame) frame = requestAnimationFrame(step);
  }
  function step(time) {
    frame = 0;
    if (!tween) return;
    const p = Math.min(1, (time - tween.t0) / DURATION);
    pos = tween.from + (tween.to - tween.from) * ease(p);
    render();
    if (p < 1) frame = requestAnimationFrame(step);
    else tween = null;
  }
  // The shortest way round to card i.
  function goTo(i) {
    const front = Math.round(target);
    go(front + wrap(i - front));
  }

  // Playing ---------------------------------------------------------------------
  let playing = !reduced.matches;
  const holds = new Set(); // why it is holding: hover, focus, offscreen, hidden, drag
  let timer = 0;

  function schedule() {
    clearTimeout(timer);
    if (playing && holds.size === 0) timer = setTimeout(() => { go(Math.round(target) + 1); schedule(); }, EVERY);
  }
  function setPlaying(on) {
    playing = on;
    // The changing words are announced only when they change on request.
    now.setAttribute('aria-live', on ? 'off' : 'polite');
    schedule();
  }
  function hold(reason, on) {
    if (on) holds.add(reason); else holds.delete(reason);
    schedule();
  }

  // Asking ----------------------------------------------------------------------
  // A user's own step keeps the ring going, but restarts the wait.
  cards.forEach((card, i) => card.addEventListener('click', () => {
    if (moved || performance.now() < quietUntil) return;
    now.setAttribute('aria-live', 'polite');
    goTo(i);
    schedule();
  }));
  carousel.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      now.setAttribute('aria-live', 'polite');
      go(Math.round(target) + (event.key === 'ArrowRight' ? 1 : -1));
      schedule();
    }
  });

  // Holding while the pointer or focus is on it.
  carousel.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') hold('hover', true); });
  carousel.addEventListener('pointerleave', () => hold('hover', false));
  carousel.addEventListener('focusin', () => hold('focus', true));
  carousel.addEventListener('focusout', event => { if (!carousel.contains(event.relatedTarget)) hold('focus', false); });
  new IntersectionObserver(([entry]) => hold('offscreen', !entry.isIntersecting), { threshold: 0.25 }).observe(ring);
  document.addEventListener('visibilitychange', () => hold('hidden', document.hidden));

  // Dragging sideways turns the ring; letting go settles on the nearest card,
  // carried on a little by a quick flick, but never more than one card from
  // where the drag began.
  let drag = null;
  let moved = false;
  let quietUntil = 0; // the click that ends a drag does not choose a card
  ring.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    drag = { x: event.clientX, pos, id: event.pointerId, last: event.clientX, t: performance.now(), v: 0 };
    moved = false;
  });
  ring.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!moved && Math.abs(dx) < 6) return;
    if (!moved) {
      moved = true;
      ring.setPointerCapture(drag.id);
      section.classList.add('is-dragging');
      hold('drag', true);
      tween = null;
    }
    const t = performance.now();
    drag.v = (event.clientX - drag.last) / Math.max(1, t - drag.t);
    drag.last = event.clientX;
    drag.t = t;
    pos = drag.pos - dx / S;
    target = pos;
    render();
  });
  const release = () => {
    if (!drag) return;
    const wasMoved = moved;
    const from = Math.round(drag.pos);
    const ahead = pos - (drag.v * 220) / S; // where a flick would carry it
    drag = null;
    section.classList.remove('is-dragging');
    if (wasMoved) {
      now.setAttribute('aria-live', 'polite');
      go(Math.max(from - 1, Math.min(from + 1, Math.round(ahead))));
      hold('drag', false);
      quietUntil = performance.now() + 350;
      moved = false;
    }
  };
  ring.addEventListener('pointerup', release);
  ring.addEventListener('pointercancel', release);

  // Go -----------------------------------------------------------------------------
  measure();
  setPlaying(playing);
  let resizeFrame = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(measure);
  });
  reduced.addEventListener?.('change', () => { if (reduced.matches) setPlaying(false); });
}
