// Our Approach (process.css): a roadmap through the four phases.
//
// Wide screens ("map"): the stage holds on screen (position: sticky) while
// the section scrolls past it. An S-shaped line winds down the right of the
// stage: in from above, to milestone 01 on the right, back across to 02 on
// the left, across to 03 on the right, back to 04 on the left, and away
// below. Each card sits just right of its milestone, level with it. The
// line, the milestones and the cards are all placed from one set of
// coordinates (rows and two columns) worked out in layoutMap().
// The scroll draws the line, a small light at its tip, pausing at each
// milestone; as it arrives the milestone fills and its card settles in, and
// the phase is told on the left. Scrolling back reverses it; clicking a
// milestone glides to that phase.
// Narrow screens ("flow"): the cards stack beside a line down the left that
// fills as they pass the lower part of the screen.
// Reduced motion (or no script): everything shown, the line drawn in full.

const section = document.querySelector('.process');
if (section) section.chromeLevel = () => 0; // off-white: the header is dark
if (section) start();

function start() {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const wide = matchMedia('(min-width: 60rem) and (min-height: 36rem)');
  const map = section.querySelector('.pc-map');
  const steps = [...section.querySelectorAll('.pc-step')];
  const cards = steps.map(s => s.querySelector('.pc-card'));
  const track = section.querySelector('.pc-track');
  const line = section.querySelector('.pc-line');
  const marker = section.querySelector('.pc-marker');
  const halo = section.querySelector('.pc-marker-halo');
  const fade = section.querySelector('#pc-fade');
  const fadeStops = ['a', 'b', 'c', 'd'].map(k => section.querySelector(`.pc-fade-${k}`));
  const svgNS = 'http://www.w3.org/2000/svg';
  const ruler = document.createElementNS(svgNS, 'path'); // measures parts of the line

  // The phase being read, on the left: one item per phase, all in one cell.
  const now = section.querySelector('.pc-now');
  const nowItems = steps.map(step => {
    const item = document.createElement('div');
    item.className = 'pc-now-item';
    const title = document.createElement('p');
    title.className = 'pc-now-title';
    title.textContent = step.querySelector('.pc-step-title').textContent;
    const text = document.createElement('p');
    text.className = 'pc-now-text';
    text.textContent = step.querySelector('.pc-step-text').textContent;
    item.append(title, text);
    now.append(item);
    return item;
  });

  const flowMarker = document.createElement('span');
  flowMarker.className = 'pc-flow-marker';
  flowMarker.setAttribute('aria-hidden', 'true');
  map.append(flowMarker);

  // The journey's clock, in units: the line drawn in from above, a pause at
  // each milestone, the travel between, and the line drawn away below.
  const LEAD = 0.55, HOLD = 0.5, TRAVEL = 1, TAIL = 0.45, END_HOLD = 0.3;
  const SCREENS_PER_UNIT = 0.35; // scroll, in screens, for each unit
  let mode = '';
  let geo = null;
  let pieces = [];
  let units = 1;
  let active = -1;
  let queued = false;

  // Modes ---------------------------------------------------------------------
  function setMode(next) {
    mode = next;
    if (mode) section.setAttribute('data-pc-mode', mode);
    else section.removeAttribute('data-pc-mode');
    section.removeAttribute('data-pc-compact');
    section.style.height = '';
    steps.forEach(s => { s.style.cssText = ''; });
  }

  function pickMode() {
    const next = !motion.matches ? '' : wide.matches ? 'map' : 'flow';
    if (next !== mode || geo === null) setMode(next);
    else if (mode === 'map') section.removeAttribute('data-pc-compact');
    layout();
  }

  function layout() {
    // Where even compact cards won't fit the roadmap, it runs down the page.
    if (mode === 'map' && !layoutMap()) setMode('flow');
    if (mode !== 'map') layoutFlow();
    measureNow();
    render();
  }

  // The roadmap ---------------------------------------------------------------
  function layoutMap() {
    const W = map.clientWidth;
    const H = map.clientHeight;
    const DOT_R = section.querySelector('.pc-dot').offsetWidth / 2;
    const CARD_GAP = 20;    // from a milestone's edge to its card
    const CLEAR = 12;       // least room between a card and the line

    // Columns. The cards are all one width; the right-hand milestones sit so
    // their cards end at the map's edge, the left-hand ones well across.
    const cw = Math.min(25 * 16, Math.max(16 * 16, W * 0.44));
    const xR = W - 2 - cw - CARD_GAP - DOT_R;
    const span = Math.max(W * 0.4, 13 * 16);
    const xL = Math.max(DOT_R + 4, xR - span);
    if (xR - xL < 12 * 16) return false;

    // Cards: one height for all four (the tallest), compact if need be.
    section.style.setProperty('--pc-card-w', `${cw.toFixed(0)}px`);
    const tallest = () => {
      section.style.setProperty('--pc-card-h', 'auto');
      return Math.max(...cards.map(c => c.offsetHeight));
    };
    // Rows: four, evenly spaced; the line crosses between them, and its ends
    // run a little way past the first and last milestones.
    const rowsFor = h => {
      const r = Math.min(56, Math.max(26, (xR - xL) / 5));
      const tail = r + 18;
      // The faded ends may run out past the map, into the stage's margins.
      const over = Math.min(tail, 64);
      const step = Math.min(13 * 16, (H + 2 * over - 2 * tail) / 4);
      return { step, r, tail, ok: step >= h + 2 * CLEAR + 4 };
    };
    let h = tallest();
    let rows = rowsFor(h);
    if (!rows.ok) {
      section.setAttribute('data-pc-compact', '');
      h = tallest();
      rows = rowsFor(h);
      if (!rows.ok) { section.removeAttribute('data-pc-compact'); return false; }
    }
    section.style.setProperty('--pc-card-h', `${h}px`);
    const { step, tail } = rows;
    // A corner's radius: no more than the room between a card and the line
    // crossing above or below it allows, so the curve stays clear of it.
    const r = Math.min(rows.r, (step - h) / 2 - 4 + CARD_GAP);
    const total = 4 * step + 2 * tail;
    const top = (H - total) / 2;
    const ys = [0, 1, 2, 3].map(i => top + tail + step / 2 + i * step);
    const xs = [xR, xL, xR, xL];
    const xMid = (xL + xR) / 2;

    // The line, as one path. Between two milestones: down from the first,
    // round a corner onto a crossing midway between their rows, across, and
    // round a corner down into the second.
    const cross = (ax, bx, runY, by) => {
      const dir = Math.sign(bx - ax);
      const s1 = dir < 0 ? 1 : 0;
      const s2 = dir < 0 ? 0 : 1;
      return `V${runY - r}A${r} ${r} 0 0 ${s1} ${ax + dir * r} ${runY}`
        + `H${bx - dir * r}A${r} ${r} 0 0 ${s2} ${bx} ${runY + r}V${by}`;
    };
    const yTop = ys[0] - step / 2 - tail;
    const parts = [`M${xMid} ${yTop}` + cross(xMid, xs[0], ys[0] - step / 2, ys[0])];
    for (let i = 1; i < 4; i++) parts.push(cross(xs[i - 1], xs[i], ys[i - 1] + step / 2, ys[i]));
    const yEnd = ys[3] + step / 2 + tail;
    parts.push(cross(xs[3], xMid, ys[3] + step / 2, yEnd));
    const d = parts.join('');
    track.setAttribute('d', d);
    line.setAttribute('d', d);

    // How far along the line each milestone is.
    const lens = [];
    let prefix = '';
    parts.slice(0, 4).forEach(part => {
      prefix += part;
      ruler.setAttribute('d', prefix);
      lens.push(ruler.getTotalLength());
    });
    const length = line.getTotalLength();
    line.style.strokeDasharray = `${length} ${length}`;

    // The fade at both ends of the line.
    fade.setAttribute('y1', yTop.toFixed(1));
    fade.setAttribute('y2', yEnd.toFixed(1));
    const f = Math.min(0.2, (tail + step * 0.25) / (yEnd - yTop));
    fadeStops[1].setAttribute('offset', f.toFixed(3));
    fadeStops[2].setAttribute('offset', (1 - f).toFixed(3));

    // Milestones and cards, from the same points.
    steps.forEach((s, i) => {
      const left = xs[i] + DOT_R + CARD_GAP;
      s.style.left = `${left.toFixed(1)}px`;
      s.style.top = `${(ys[i] - h / 2).toFixed(1)}px`;
      s.style.setProperty('--pc-dot-x', `${(xs[i] - left).toFixed(1)}px`);
    });
    geo = { length, lens };

    // The clock, and the scroll it takes.
    pieces = [];
    let u = 0;
    const push = (du, from, to) => { pieces.push([u, u + du, from, to]); u += du; };
    push(LEAD, 0, lens[0]);
    lens.forEach((len, i) => {
      push(HOLD, len, len);
      if (i < lens.length - 1) push(TRAVEL, len, lens[i + 1]);
    });
    push(TAIL, lens[3], length);
    push(END_HOLD, length, length);
    units = u;
    section.style.height = `${Math.round(innerHeight * (1 + units * SCREENS_PER_UNIT))}px`;
    return true;
  }

  function layoutFlow() {
    const listTop = map.getBoundingClientRect().top;
    const centre = el => { const b = el.getBoundingClientRect(); return b.top + b.height / 2 - listTop; };
    const dots = steps.map(s => s.querySelector('.pc-dot'));
    const first = centre(dots[0]);
    const last = centre(dots[dots.length - 1]);
    map.style.setProperty('--pc-line-top', `${first.toFixed(1)}px`);
    map.style.setProperty('--pc-line-h', `${(last - first).toFixed(1)}px`);
    geo = { flow: true, first, span: last - first, dots: dots.map(dot => centre(dot) - first) };
  }

  // Drawing -------------------------------------------------------------------
  function progress() {
    const b = section.getBoundingClientRect();
    const run = section.offsetHeight - innerHeight;
    return run > 0 ? Math.min(1, Math.max(0, -b.top / run)) : 1;
  }

  function lengthAt(u) {
    for (const [u0, u1, a, b] of pieces) {
      if (u <= u1) {
        const t = (u - u0) / (u1 - u0 || 1);
        return a + (b - a) * t * t * (3 - 2 * t); // ease in and out of each pause
      }
    }
    return geo.length;
  }

  function render() {
    queued = false;
    if (!geo) return;
    let reached = steps.length;

    if (mode === 'map') {
      const len = lengthAt(progress() * units);
      line.style.strokeDashoffset = (geo.length - len).toFixed(2);
      const p = line.getPointAtLength(Math.max(0.01, len));
      for (const c of [marker, halo]) { c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1)); }
      reached = geo.lens.filter(l => len >= l - 0.5).length;
    } else if (mode === 'flow') {
      const top = map.getBoundingClientRect().top + geo.first;
      const fill = Math.min(geo.span, Math.max(0, innerHeight * 0.66 - top));
      map.style.setProperty('--pc-fill', `${fill.toFixed(1)}px`);
      reached = geo.dots.filter(d => fill >= d - 0.5).length;
    }

    steps.forEach((step, i) => {
      step.classList.toggle('is-on', i < reached);
      step.classList.toggle('is-now', !!mode && i === reached - 1);
    });
    tell(Math.max(0, reached - 1));
  }

  // The link follows straight after the phase's last line; the room a
  // shorter phase leaves is made up below the link, so the column (centred
  // on the left) keeps the heading still.
  let nowHeights = [];
  function measureNow() {
    nowHeights = nowItems.map(item => {
      nowItems.forEach(other => other.classList.toggle('is-active', other === item));
      return item.offsetHeight;
    });
    active = -1;
  }

  function tell(i) {
    if (i === active) return;
    active = i;
    nowItems.forEach((item, k) => item.classList.toggle('is-active', k === i));
    const slack = mode === 'map' && nowHeights.length ? Math.max(...nowHeights) - nowHeights[i] : 0;
    section.querySelector('.pc-action').style.marginBottom = slack ? `${slack}px` : '';
  }

  // Milestones: glide to the phase -------------------------------------------
  steps.forEach((step, i) => {
    step.querySelector('.pc-dot').addEventListener('click', () => {
      if (!mode) return;
      let y;
      if (mode === 'map') {
        const piece = pieces[1 + i * 2]; // the middle of its pause
        const u = (piece[0] + piece[1]) / 2;
        const top = section.getBoundingClientRect().top + scrollY;
        y = top + (u / units) * (section.offsetHeight - innerHeight);
      } else {
        const b = step.getBoundingClientRect();
        y = scrollY + b.top - innerHeight * 0.3;
      }
      if (window.lenis) window.lenis.scrollTo(y, { duration: 1.2, force: true });
      else window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });

  // Wiring ----------------------------------------------------------------------
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  const { gsap, ScrollTrigger } = window;
  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.create({ trigger: section, start: 'top bottom', end: 'bottom top', onUpdate: queue, onRefresh: queue });
  }
  addEventListener('scroll', queue, { passive: true });
  let resizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { alignTitle(); pickMode(); window.ScrollTrigger?.refresh(); }, 120);
  });
  motion.addEventListener?.('change', pickMode);
  wide.addEventListener?.('change', pickMode);

  alignTitle();
  pickMode();
  document.fonts?.ready.then(() => { alignTitle(); layout(); window.ScrollTrigger?.refresh(); });
}

// "OUR" and "Approach." start on one line: the ink of the O and of the A's
// foot, not their letter boxes. Draw each word's first letter, find how far
// its ink sits in from the word's edge, and pull each word left by that much.
function alignTitle() {
  const small = section.querySelector('.pc-title-small');
  const big = section.querySelector('.pc-title-big');
  if (!small || !big) return;
  // How far in from its left and right edges a letter's ink sits.
  const margins = (el, letter) => {
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    const S = 4;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(size * S * 1.6);
    canvas.height = Math.ceil(size * S * 1.4);
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.font = `${cs.fontStyle} ${cs.fontWeight} ${size * S}px ${cs.fontFamily}`;
    const pad = size * S * 0.2;
    pen.fillText(letter, pad, size * S * 1.1);
    const advance = pen.measureText(letter).width;
    const { data, width, height } = pen.getImageData(0, 0, canvas.width, canvas.height);
    let min = Infinity, max = -Infinity;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 40) { if (x < min) min = x; if (x > max) max = x; }
      }
    }
    if (min === Infinity) return { left: 0, right: 0 };
    return { left: (min - pad) / S, right: (pad + advance - max - 1) / S };
  };
  const sFirst = margins(small, small.textContent.trim()[0].toUpperCase());
  const bFirst = margins(big, big.textContent.trim()[0]);

  // Left edges only: "OUR" keeps its own spacing (process.css).
  big.style.marginLeft = `${(-bFirst.left).toFixed(2)}px`;
  small.style.marginLeft = `${(-sFirst.left).toFixed(2)}px`;
}
