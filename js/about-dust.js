// About page hero: the homepage's dust (js/about.js there). Fine dust drifts
// in and gathers into the headline, which then turns solid; scrolling on, the
// headline goes back to dust, letter by letter from the left, and scrolling up
// gathers it again. In between it stands still.
// Without the script, or with reduced motion, the headline is simply shown.
(() => {
  const hero = document.querySelector('.ap-hero');
  const title = hero?.querySelector('.ap-hero-title');
  if (!title || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const inOut = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
  const lerp = (a, b, t) => a + (b - a) * t;

  const INTRO = 2500; // ms: gathering, then solid
  const canvas = document.createElement('canvas');
  canvas.className = 'ap-dust';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  hero.append(canvas);
  hero.setAttribute('data-ap-dust', '');

  let W = 0;
  let H = 0;
  let dpr = 1;
  let groups = []; // the grains, by colour
  let begun = 0; // when the gathering started
  let visible = true;
  let frame = 0;

  // The headline's words, where they stand, drawn small enough to sample.
  function sample() {
    const box = hero.getBoundingClientRect();
    const byColor = new Map();
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const style = getComputedStyle(node.parentElement);
      const { color } = style;
      const size = parseFloat(style.fontSize);
      const pad = Math.ceil(size * 0.1);
      for (const match of node.textContent.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const c = document.createElement('canvas');
        c.width = Math.ceil(r.width) + pad * 2;
        c.height = Math.ceil(r.height) + pad * 2;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
        const m = g.measureText(match[0]);
        const up = m.fontBoundingBoxAscent ?? size;
        const down = m.fontBoundingBoxDescent ?? size * 0.25;
        // Drawn to the width it has on the page.
        g.translate(pad, 0);
        g.scale(r.width / (m.width || 1), 1);
        g.fillText(match[0], 0, pad + (r.height - up - down) / 2 + up);
        const data = g.getImageData(0, 0, c.width, c.height).data;
        const points = byColor.get(color) ?? [];
        byColor.set(color, points);
        for (let y = 0; y < c.height; y += 2) {
          for (let x = 0; x < c.width; x += 2) {
            if (data[(y * c.width + x) * 4 + 3] > 128) points.push([x + r.left - box.left - pad, y + r.top - box.top - pad]);
          }
        }
      }
    }
    return byColor;
  }

  function measure() {
    W = hero.clientWidth;
    H = hero.clientHeight;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const compact = W <= 896;
    const byColor = sample();
    let total = 0;
    byColor.forEach(points => { total += points.length; });
    if (!total) { hero.removeAttribute('data-ap-dust'); return; }
    const N = Math.min(compact ? 3500 : 9000, total);
    const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    groups = [...byColor].map(([color, points]) => ({
      color,
      grains: Array.from({ length: Math.round((N * points.length) / total) }, () => {
        const [x, y] = points[Math.floor(Math.random() * points.length)];
        return {
          x: x + Math.random() * 2,
          y: y + Math.random() * 2,
          // Where it drifts: out across the screen, a little upward like dust.
          mx: lerp(x, W / 2 + bell() * W * 0.55, 0.9),
          my: lerp(y, H / 2 + bell() * H * 0.5, 0.9) - Math.random() * H * 0.06,
          order: x / W, // the letters come and go left to right
          late: Math.random(),
          phase: Math.random() * Math.PI * 2,
          turn: (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6),
          size: (compact ? 1.5 : 1.9) * (0.75 + Math.random() * 0.6),
        };
      }),
    }));
    wake();
  }

  function draw(time) {
    frame = 0;
    const t = begun ? time - begun : 0;
    const gone = clamp((scrollY / (H || 1) - 0.06) / 0.5); // the headline going back to dust
    const intro = t < INTRO;
    const solid = (intro ? smooth((t - 1950) / 350) : 1) * (1 - smooth(gone / 0.1));
    title.style.opacity = solid.toFixed(3);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const dust = intro
      ? smooth(t / 450) * (1 - smooth((t - 2100) / 400))
      : smooth(gone / 0.05) * (1 - smooth((gone - 0.75) / 0.25));
    if (dust > 0.002) {
      ctx.globalAlpha = dust;
      for (const { color, grains } of groups) {
        ctx.fillStyle = color;
        for (const p of grains) {
          // out: 0 in its letter, 1 adrift.
          const out = intro
            ? 1 - inOut((t - 250 - p.order * 400 - p.late * 250) / 1150)
            : smooth((gone - p.order * 0.35 - p.late * 0.1) / 0.5);
          let x = p.x;
          let y = p.y;
          if (out > 0) {
            // Adrift, turning a little as it goes.
            const dx = (p.mx - x) * out;
            const dy = (p.my - y) * out;
            const a = p.turn * (1 - out) * 0.9;
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            x += dx * cos - dy * sin + Math.sin(time * 0.0011 + p.phase) * 12 * out;
            y += dx * sin + dy * cos + Math.cos(time * 0.0009 + p.phase * 1.3) * 12 * out;
          }
          ctx.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
        }
      }
    }
    ctx.globalAlpha = 1;
    // Once the headline has settled nothing moves until the page does.
    if (intro || (gone > 0 && gone < 1)) wake();
  }
  function wake() {
    if (!frame && visible && begun) frame = requestAnimationFrame(draw);
  }

  addEventListener('scroll', wake, { passive: true });
  // Nothing is drawn while the hero is off the screen.
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(hero);

  function begin() {
    if (begun) return;
    // Opened part-way down the page: no entrance.
    begun = performance.now() - (scrollY > innerHeight * 0.3 ? INTRO : 0);
    measure();
    let w = W;
    let h = H;
    new ResizeObserver(() => {
      if (hero.clientWidth === w && hero.clientHeight === h) return;
      w = hero.clientWidth;
      h = hero.clientHeight;
      measure();
    }).observe(hero);
  }
  document.fonts?.ready.then(begin);
  setTimeout(begin, 1200); // in case the fonts are slow
})();
