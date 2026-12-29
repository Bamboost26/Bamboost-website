// About page: the homepage's animations (about-page.css).
//   - blocks and cards rise in the first time they scroll into view
//   - headings rise word by word out of their masks (the homepage's About)
//   - the two statements brighten word by word (The bamboo principle)
//   - the four beliefs are glass panels the camera travels through (About)
//   - "grow together." grows to almost fill the width (the closing)
//   - a band of light follows the pointer across the green glass (About)
//   - the footer's columns come up one after another (the closing)
// Scroll-driven values come from the scroll position, so they run backwards
// when scrolling up. Without the script, or with reduced motion, everything
// is simply shown.
(() => {
  const page = document.querySelector('.ap');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (!page || still.matches || !('IntersectionObserver' in window)) return;
  // Motion turned off while the page is open: start again without it.
  still.addEventListener('change', () => location.reload());

  const root = document.documentElement;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const inOut = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
  const lerp = (a, b, t) => a + (b - a) * t;

  // Wraps each word of an element; make(word) returns what stands in its place.
  function splitWords(element, make) {
    for (const node of [...element.childNodes]) {
      if (node.nodeType === Node.ELEMENT_NODE) { splitWords(node, make); continue; }
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const out = document.createDocumentFragment();
      // Ordinary spaces only: words joined by a no-break space stay together.
      for (const part of node.textContent.split(/([ \t\r\n]+)/)) {
        if (part) out.append(/^[ \t\r\n]+$/.test(part) ? part : make(part));
      }
      node.replaceWith(out);
    }
  }
  function wordSpan(className, text) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return span;
  }

  // Headings: each word in its own mask.
  for (const heading of page.querySelectorAll('.ap-h2')) {
    let i = 0;
    splitWords(heading, text => {
      const mask = wordSpan('ap-w', '');
      mask.append(wordSpan('ap-w-in', text));
      mask.style.setProperty('--w', i++);
      return mask;
    });
    heading.style.setProperty('--words', i);
    heading.closest('.ap-in')?.classList.add('ap-lines');
  }

  // Statements: each word brightens as it is scrolled past.
  const statements = [...page.querySelectorAll('.ap-lead, .ap-name > p')].map(element => {
    const words = [];
    splitWords(element, text => {
      const span = wordSpan('ap-lit', text);
      words.push(span);
      return span;
    });
    return { element, words };
  });

  // The beliefs: live, the cards are placed by the camera, not by the grid.
  const fly = page.querySelector('.ap-sec--dark');
  const flyHead = fly.querySelector('.ap-head');
  const SPOTS = [
    { x: -0.68, y: -0.52, z: 0, size: 1.04 },
    { x: 0.7, y: 0.66, z: 900, size: 1.1 },
    { x: 0.66, y: -0.53, z: 1800, size: 1 },
    { x: -0.7, y: 0.68, z: 2700, size: 1.06 },
  ];
  const CAM_FROM = -1500;
  const CAM_TO = SPOTS.at(-1).z + 620;
  const FLY = 3.4; // screens of scroll
  const cards = [...fly.querySelectorAll('.ap-belief')].map((element, i) => ({ element, spot: SPOTS[i % SPOTS.length], w: 0, h: 0 }));
  cards.forEach(({ element }) => element.classList.remove('ap-in'));
  fly.setAttribute('data-ap-live', '');

  // The closing.
  const close = page.querySelector('.ap-close');
  const closeA = close.querySelector('.ap-close-a');
  const closeU = close.querySelector('.ap-close-u');
  const closeText = closeU.firstElementChild;
  const closeCta = close.querySelector('.ap-close-cta');
  close.setAttribute('data-ap-live', '');

  // The footer's columns.
  const footer = [...document.querySelectorAll('.ip-footer-inner > *, .ip-footer-legal')];
  footer.forEach((el, i) => { el.classList.add('ap-in'); el.style.setProperty('--d', i); });

  // Rising in -------------------------------------------------------------------
  const blocks = document.querySelectorAll('.ap-in');
  for (const el of page.querySelectorAll('.ap-in')) {
    const row = [...el.parentElement.children].filter(c => c.classList.contains('ap-in'));
    if (row.length > 2) el.style.setProperty('--d', row.indexOf(el)); // cards a beat apart
  }
  page.querySelectorAll('.ap-chips li').forEach((li, i) => li.style.setProperty('--c', i));
  root.classList.add('ap-js');
  const seen = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.setAttribute('data-in', '');
      seen.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  blocks.forEach(el => seen.observe(el));

  // Sizes -----------------------------------------------------------------------
  let W = 0;
  let H = 0;
  let compact = false;
  let copy = { hw: 0, hh: 0 };
  let wordH = 0;
  function measure() {
    W = root.clientWidth;
    H = innerHeight;
    compact = W <= 896;
    for (const card of cards) { card.w = card.element.offsetWidth; card.h = card.element.offsetHeight; }
    const margin = compact ? 10 : 22;
    copy = { hw: flyHead.offsetWidth / 2 + margin, hh: flyHead.offsetHeight / 2 + margin };
    // "grow together." at the size where it spans 80% of the width.
    closeU.style.fontSize = '100px';
    const size = (100 * Math.min(W * 0.8, 1500)) / (closeText.offsetWidth || 1);
    closeU.style.fontSize = `${size.toFixed(2)}px`;
    wordH = closeU.offsetHeight;
    render();
  }

  // Drawing ----------------------------------------------------------------------
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function renderStatements() {
    for (const { element, words } of statements) {
      const box = element.getBoundingClientRect();
      if (box.bottom < -H || box.top > H * 2) continue;
      // From its top entering the lower part of the screen to its foot
      // reaching the upper-middle.
      const from = H * 0.86;
      const to = H * 0.5 - box.height;
      const lit = clamp((from - box.top) / (from - to)) * words.length;
      words.forEach((word, i) => word.style.setProperty('--o', (0.16 + 0.84 * clamp(lit - i)).toFixed(3)));
    }
  }

  function renderFly() {
    const box = fly.getBoundingClientRect();
    if (box.bottom < 0 || box.top > H) return;
    const v = -box.top / H;
    const reveal = smooth((v + 0.35) / 0.5);
    const p = clamp((v - 0.1) / FLY);
    const cam = lerp(CAM_FROM, CAM_TO, lerp(p, inOut(p), 0.3)) - (1 - reveal) * 700;
    const focal = compact ? 640 : 900;
    for (const { element, spot, w, h } of cards) {
      const d = spot.z - cam; // distance in front of the camera
      const shows = smooth((4300 - d) / 950) * (1 - smooth((-d - 120) / 380)) * reveal;
      if (shows < 0.002 || d < -focal * 0.75) { element.style.opacity = '0'; continue; }
      const s = focal / (focal + d);
      const size = s * spot.size;
      // On phones the panels pass above and below the words.
      const x = spot.x * (compact ? 0.42 : 1) * W * 0.5 * s + pointer.x * 36 * s;
      const y = spot.y * (compact ? 1.2 : 1) * H * 0.5 * s + pointer.y * 22 * s;
      // Faint behind the words, brighter as it clears them.
      const hw = (w * size) / 2;
      const hh = (h * size) / 2;
      const clearX = (Math.abs(x) - (copy.hw - hw)) / (2 * hw);
      const clearY = (Math.abs(y) - (copy.hh - hh)) / (2 * hh);
      const behind = clamp((1 - Math.max(clearX, clearY)) * 2.5);
      const blur = (clamp((d - 900) / 2000) * 5 + clamp((-d - 60) / 420) * 7) * (compact ? 0.5 : 1);
      element.style.zIndex = String(Math.round(6000 - d));
      element.style.opacity = (shows * (1 - behind * 0.85)).toFixed(3);
      element.style.filter = blur > 0.35 ? `blur(${blur.toFixed(2)}px)` : '';
      element.style.transform = `translate3d(${(W / 2 + x - w / 2).toFixed(1)}px, ${(H / 2 + y - h / 2).toFixed(1)}px, 0) scale(${size.toFixed(4)})`;
      element.style.setProperty('--ap-gx', ((x / W) * 1.4 + pointer.x * 0.35).toFixed(3));
    }
  }

  function renderClose() {
    const box = close.getBoundingClientRect();
    if (box.bottom < 0 || box.top > H) return;
    const u = (H - box.top) / H; // screens since its top reached the screen's foot
    const aIn = smooth((u - 0.6) / 0.32);
    const uIn = smooth((u - 0.75) / 0.32);
    const k0 = compact ? 0.6 : 0.42;
    const k = k0 + (1 - k0) * inOut((u - 1.12) / 0.8);
    const gap = (wordH * (1 - k)) / 2; // the space its shrinking leaves above and below
    closeA.style.transform = `translate3d(0, ${gap.toFixed(1)}px, 0)`;
    closeA.firstElementChild.style.transform = `translate3d(0, ${((1 - aIn) * 112).toFixed(1)}%, 0)`;
    closeText.style.transform = `translate3d(0, ${((1 - uIn) * 60).toFixed(1)}px, 0) scale(${k.toFixed(4)})`;
    closeText.style.opacity = uIn.toFixed(3);
    const c = smooth((u - 1.75) / 0.3);
    closeCta.style.transform = `translate3d(0, ${(-gap + (1 - c) * 24).toFixed(1)}px, 0)`;
    closeCta.style.opacity = c.toFixed(3);
  }

  let queued = false;
  function render() {
    queued = false;
    renderStatements();
    renderFly();
    renderClose();
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  addEventListener('scroll', queue, { passive: true });
  // A button reached by keyboard is always shown.
  closeCta.addEventListener('focusin', () => {
    const target = close.offsetTop + close.offsetHeight - H;
    if (scrollY < target - 4) window.lenis ? window.lenis.scrollTo(target, { immediate: true, force: true }) : scrollTo(0, target);
  });

  // The pointer: the panels shift a little, and light crosses the glass.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let following = 0;
    const follow = () => {
      following = 0;
      pointer.x += (pointer.tx - pointer.x) * 0.08;
      pointer.y += (pointer.ty - pointer.y) * 0.08;
      page.style.setProperty('--ap-gx', (pointer.x * 0.5).toFixed(3));
      renderFly();
      if (Math.abs(pointer.tx - pointer.x) > 0.002 || Math.abs(pointer.ty - pointer.y) > 0.002) following = requestAnimationFrame(follow);
    };
    addEventListener('pointermove', event => {
      pointer.tx = (event.clientX / innerWidth) * 2 - 1;
      pointer.ty = (event.clientY / innerHeight) * 2 - 1;
      if (!following) following = requestAnimationFrame(follow);
    }, { passive: true });
  }

  addEventListener('resize', measure);
  document.fonts?.ready.then(measure);
  measure();
})();
