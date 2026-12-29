// About Bamboost: "We've got you." becomes Bamboost.
//
// The section is pulled up over the last frame of Section 04, where the reply
// fills the screen in forest green (js/recognition.js), and pins as that
// section ends. One GSAP timeline, scrubbed by ScrollTrigger, drives a single
// number, t, from 0 to 1; render() draws everything from it, so the sequence
// is smooth and runs backwards exactly when scrolling up:
//
//   0.00  the same words, in the same place, on the same green
//   0.00  the letters dissolve, left to right, into fine dust that drifts
//         across the screen; the green gives way to off-white and the dust
//         turns forest green (invisible for a moment as the two cross)
//   0.36  the dust is drawn back towards the centre and gathers precisely into
//         Bamboost's logo (its points are sampled from the logo image itself)
//   0.68  the real logo comes in over the dust, sharp and solid
//   0.80  the logo rises and shrinks into the navigation bar, where it becomes
//         the bar's own logo (hidden until then)
//
// After that (renderGallery), the off-white deepens into a softly lit forest
// green, the copy rises in at the centre line by line and holds, and the six
// points appear as floating glass panels at different depths around it. The
// camera then travels forward through them: each panel is a point in 3D,
// projected with perspective, so far panels are small, soft and slow and near
// ones large, sharp and fast. Each comes out from behind the copy, small and
// faint, and grows as it slides out to one of the four corners and off the
// screen; the copy always stays in front. The pointer shifts them
// a little, nearer ones more.
//
// With reduced motion, or without GSAP, the copy sits centred over a grid of
// the six panels (about.css). On phones there is less dust and less drift.
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const inOut = value => {
  const t = clamp(value);
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
};
const outCubic = value => 1 - (1 - clamp(value)) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;

// Scroll lengths, in screens.
const INTRO = 4.6; // the entrance: dust and logo
const DEEPEN = 0.4; // the green comes in and the copy rises, before the camera moves
const FLY = 4.4; // the camera's journey through the panels
const TAIL = 0.45; // the copy alone, held before the section moves on
const TOTAL = INTRO + DEEPEN + FLY + TAIL;
const PACE = 0.62; // the real scroll for each screen above
const GREEN = [36, 73, 45]; // #24492d
const PAPER = [247, 247, 242]; // #f7f7f2
const FOREST = [18, 59, 34]; // #123b22

// The six panels in space: x and y as a share of the half-screen from its
// centre, depth (z) in px along the camera's path, and a size.
// Each lies on a line out to one of the four corners, so far off it sits
// small behind the copy and, as the camera nears, grows and slides out to
// its corner. Uneven on purpose: no two the same distance apart, the same
// size or quite the same angle out.
const SPOTS = [
  { x: -0.86, y: -0.74, z: 0, size: 1 },
  { x: 0.9, y: 0.7, z: 720, size: 1.12 },
  { x: 0.82, y: -0.78, z: 1400, size: 0.94 },
  { x: -0.92, y: 0.66, z: 2120, size: 1.06 },
  { x: -0.8, y: -0.62, z: 2820, size: 1.14 },
  { x: 0.88, y: 0.76, z: 3540, size: 0.98 },
];
const CAM_FROM = -1500; // where the camera starts: the first panel a way off
const CAM_TO = SPOTS.at(-1).z + 620; // where it ends: past the last
const FAR = 4300; // panels further than this are not yet seen
const mix = (a, b, t) => a.map((value, i) => Math.round(lerp(value, b[i], t)));
const rgb = c => `rgb(${c[0]} ${c[1]} ${c[2]})`;

// A small seeded random generator, so the dust falls the same way every time.
function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const section = document.getElementById('about');
const recognition = document.getElementById('recognition');
const { gsap, ScrollTrigger } = window;
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const live = section && recognition && gsap && ScrollTrigger && motion.matches
  && recognition.hasAttribute('data-rq-live') && typeof recognition.replyEnd === 'function';

if (section && !live) section.chromeLevel = () => 0; // off-white: the header is dark
if (live) start();

function start() {
  gsap.registerPlugin(ScrollTrigger);
  section.setAttribute('data-ab-live', '');

  const stage = section.querySelector('.ab-stage');
  const canvas = section.querySelector('.ab-canvas');
  const ctx = canvas.getContext('2d');
  const logo = section.querySelector('.ab-logo');
  const helloLabel = section.querySelector('.ab-hello');
  const header = document.getElementById('top-bar');
  const compactQuery = matchMedia('(max-width: 56rem)');

  const S = { u: 0, t: 0 };
  let lastV = NaN;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let compact = false;
  let ready = false;
  let words = null; // the reply's words, as Section 04 leaves them
  let center = null; // the logo's box while it gathers, in the middle
  let helloAt = { x: 0, y: 0 }; // where "Introducing" stands: its centre, its foot
  let home = null; // its box in the final layout
  let lines = []; // the copy's lines, in reading order
  let bg = 0; // how far the off-white has come in
  let lastT = -1;

  // The dust: where each grain starts (in a letter), drifts to, and ends (in
  // the logo), with its own timing, size and swirl.
  let N = 0;
  let P = null;

  // The copy -------------------------------------------------------------------

  // Splits each block of copy into its lines, each in its own mask, so they can
  // rise in one after another. The words themselves stay as they are.
  const blocks = [...section.querySelectorAll('[data-ab-lines]')].map(element => ({
    element,
    text: element.textContent.replace(/\s+/g, ' ').trim(),
  }));
  const action = section.querySelector('[data-ab-line] > .ab-cta');
  // The navigation bar's logo, where the gathered logo comes to rest.
  const navLogo = header.querySelector('.logo');
  const navLogoImg = header.querySelector('.logo-dark');
  // The six glass panels, each with its place in space and its measured size.
  const cards = [...section.querySelectorAll('.ab-point')].map((element, i) => ({
    element, spot: SPOTS[i % SPOTS.length], w: 0, h: 0,
  }));
  const side = section.querySelector('.ab-side'); // the copy at the centre
  let copyBox = { x: 0, y: 0, hw: 0, hh: 0 }; // its centre and half size, with a margin
  let lit = 0; // how far the lit forest green has come in
  function splitLines() {
    lines = [];
    blocks.forEach(({ element, text }) => {
      element.textContent = '';
      const spans = text.split(' ').map(word => {
        const span = document.createElement('span');
        span.textContent = word;
        element.append(span, ' ');
        return span;
      });
      const rows = [];
      spans.forEach(span => {
        const top = span.offsetTop;
        const row = rows.at(-1);
        if (row && Math.abs(row.top - top) < 2) row.words.push(span.textContent);
        else rows.push({ top, words: [span.textContent] });
      });
      element.textContent = '';
      rows.forEach((row, i) => {
        const outer = document.createElement('span');
        outer.className = 'ab-line';
        const inner = document.createElement('span');
        inner.className = 'ab-line-in';
        inner.textContent = row.words.join(' ');
        outer.append(inner);
        element.append(outer);
        if (i < rows.length - 1) element.append(' ');
        lines.push(inner);
      });
    });
    if (action) lines.push(action);
  }

  // Layout and sampling ---------------------------------------------------------

  // The points of a drawing: every pixel at least half covered, stepping by
  // `step`, with the canvas's offset added.
  function pointsOf(source, ox, oy, step) {
    const { width, height } = source.canvas;
    const data = source.getImageData(0, 0, width, height).data;
    const out = [];
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        if (data[(y * width + x) * 4 + 3] > 128) out.push(x + ox, y + oy);
      }
    }
    return out;
  }
  function scratch(width, height) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(width));
    c.height = Math.max(1, Math.ceil(height));
    return c.getContext('2d', { willReadFrequently: true });
  }
  // Picks n points (x, y pairs) at random, sorted left to right, so grains from
  // the left of the words end up in the left of the logo.
  function pick(points, n, rand) {
    const count = points.length / 2;
    const chosen = [];
    for (let i = 0; i < n; i += 1) {
      const k = Math.floor(rand() * count) * 2;
      chosen.push([points[k] + rand() - 0.5, points[k + 1] + rand() - 0.5]);
    }
    return chosen.sort((a, b) => a[0] - b[0]);
  }
  // The font and baseline Section 04 draws its words with, for the canvas.
  function wordsFont(w) {
    return `500 ${w.font}px ${getComputedStyle(document.body).fontFamily}`;
  }
  function setWordsStyle(target, w) {
    target.font = wordsFont(w);
    if ('letterSpacing' in target) target.letterSpacing = '0px';
    target.textBaseline = 'alphabetic';
    target.textAlign = 'left';
    const m = target.measureText(w.text);
    const ascent = m.fontBoundingBoxAscent ?? w.font * 0.97;
    const descent = m.fontBoundingBoxDescent ?? w.font * 0.25;
    // CSS centres the font's own height in the line box.
    return w.y + (w.lineBox - (ascent + descent)) / 2 + ascent;
  }

  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    words = recognition.replyEnd();
    if (!W || !H || !words || !logo.naturalWidth) return;
    compact = compactQuery.matches;
    section.toggleAttribute('data-ab-compact', compact);
    section.style.height = `${Math.round((TOTAL * PACE + 1) * H)}px`;
    section.style.setProperty('--ab-header', `${header.offsetHeight}px`);

    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    // The final layout first, with every line in place.
    logo.style.transform = 'none';
    splitLines();
    // Its place: the navigation bar's logo (the bar is fixed, and the stage
    // fills the screen while it is pinned, so the two share coordinates).
    const box = navLogoImg.getBoundingClientRect();
    home = { x: box.left, y: box.top, w: box.width, h: box.height };
    logo.style.left = `${home.x.toFixed(2)}px`;
    logo.style.top = `${home.y.toFixed(2)}px`;
    logo.style.width = `${home.w.toFixed(2)}px`;
    const ratio = logo.naturalHeight / logo.naturalWidth;
    const cw = compact ? W * 0.84 : Math.min(W * 0.52, 880, (H * 0.5) / ratio);
    center = { x: (W - cw) / 2, y: (H - cw * ratio) / 2, w: cw, h: cw * ratio };

    // The copy's box on the stage, which no panel may cover, and each
    // panel's own size.
    const stageBox = stage.getBoundingClientRect();
    const sideBox = side.getBoundingClientRect();
    const margin = compact ? 10 : 22;
    copyBox = {
      x: sideBox.left - stageBox.left + sideBox.width / 2,
      y: sideBox.top - stageBox.top + sideBox.height / 2,
      hw: sideBox.width / 2 + margin,
      hh: sideBox.height / 2 + margin,
    };
    cards.forEach(card => {
      card.w = card.element.offsetWidth;
      card.h = card.element.offsetHeight;
    });

    // Where the grains start: the reply's words.
    const pad = 4;
    const wordsCtx = scratch(words.width + pad * 2 + words.font, words.lineBox + pad * 2);
    const baseline = setWordsStyle(wordsCtx, words) - words.y + pad;
    wordsCtx.fillStyle = '#000';
    wordsCtx.fillText(words.text, pad, baseline);
    const from = pointsOf(wordsCtx, words.x - pad, words.y - pad, 1);

    // Where they end: the logo itself, drawn at its gathering size.
    const logoCtx = scratch(center.w, center.h);
    logoCtx.drawImage(logo, 0, 0, center.w, center.h);
    const to = pointsOf(logoCtx, center.x, center.y, 1);
    // …and "Introducing" above it, drawn where its label stands, so some of
    // the dust gathers into those letters too (counted twice, as its letters
    // are thin beside the logo's).
    const hs = getComputedStyle(helloLabel);
    const helloFont = parseFloat(hs.fontSize) || 16;
    helloAt = { x: center.x + center.w / 2, y: center.y - center.h * 0.08 };
    const helloText = helloLabel.textContent.trim().toUpperCase();
    const helloCtx = scratch(1, 1);
    const helloSet = c => {
      c.font = `${hs.fontWeight} ${helloFont}px ${hs.fontFamily}`;
      if ('letterSpacing' in c) c.letterSpacing = '0px';
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
    };
    helloSet(helloCtx);
    const hm = helloCtx.measureText(helloText);
    const hAscent = hm.fontBoundingBoxAscent ?? helloFont * 0.9;
    const hDescent = hm.fontBoundingBoxDescent ?? helloFont * 0.25;
    const helloW = Math.ceil(hm.width) + 4;
    const textCtx = scratch(helloW, helloFont + 4);
    helloSet(textCtx);
    textCtx.fillStyle = '#000';
    // CSS: line-height 1, so the font's height is centred in a box one size tall.
    textCtx.fillText(helloText, 2, 2 + (helloFont - (hAscent + hDescent)) / 2 + hAscent);
    const helloPoints = pointsOf(textCtx, helloAt.x - helloW / 2 - 2, helloAt.y - helloFont - 2, 1);
    to.push(...helloPoints, ...helloPoints);
    if (!from.length || !to.length) return;

    N = compact ? 2200 : 6500;
    const rand = random(20240611);
    const a = pick(from, N, rand);
    const b = pick(to, N, rand);
    const minX = a[0][0];
    const spanX = Math.max(1, a[N - 1][0] - minX);
    // A rough bell curve, so the dust is denser near the middle.
    const bell = () => (rand() + rand() + rand() - 1.5) / 1.5;
    P = {
      sx: new Float32Array(N), sy: new Float32Array(N),
      mx: new Float32Array(N), my: new Float32Array(N),
      dx: new Float32Array(N), dy: new Float32Array(N),
      leave: new Float32Array(N), gather: new Float32Array(N),
      phase: new Float32Array(N), size: new Float32Array(N), swirl: new Float32Array(N),
    };
    const reach = compact ? [0.46, 0.4] : [0.5, 0.44];
    for (let i = 0; i < N; i += 1) {
      const [sx, sy] = a[i];
      P.sx[i] = sx;
      P.sy[i] = sy;
      // Drifts out across the screen, carried a little upward like dust.
      P.mx[i] = lerp(sx, W / 2 + bell() * W * reach[0], 0.9);
      P.my[i] = lerp(sy, H / 2 + bell() * H * reach[1], 0.9) - rand() * H * 0.06;
      P.dx[i] = b[i][0];
      P.dy[i] = b[i][1];
      // The letters go left to right.
      P.leave[i] = 0.11 * ((sx - minX) / spanX) + rand() * 0.03;
      P.gather[i] = rand() * 0.08;
      P.phase[i] = rand() * Math.PI * 2;
      P.size[i] = (compact ? 1.35 : 1.15) * (0.75 + rand() * 0.6);
      P.swirl[i] = (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.6);
    }
    ready = true;
    lastT = -1;
    lastV = NaN;
    render();
    renderGallery();
  }

  // Render -------------------------------------------------------------------------

  function render() {
    if (!ready) return;
    const t = S.t;
    if (t === lastT) return;
    lastT = t;
    stage.toggleAttribute('data-on', t > 0);
    if (t <= 0) {
      navLogo.style.opacity = ''; // before the section, the bar keeps its logo
      return;
    }

    // The green gives way to off-white while the dust drifts; the dust turns
    // from off-white to forest green, so for a moment it all but disappears.
    bg = smooth((t - 0.1) / 0.2);
    const color = mix(PAPER, GREEN, smooth((t - 0.12) / 0.2));
    paint();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // The words, as Section 04 leaves them, giving way to their dust.
    const solid = 1 - smooth(t / 0.035);
    if (solid > 0) {
      ctx.globalAlpha = solid;
      ctx.fillStyle = rgb(PAPER);
      const baseline = setWordsStyle(ctx, words);
      ctx.fillText(words.text, words.x, baseline);
    }

    // The dust.
    const dust = smooth(t / 0.012) * (1 - smooth((t - 0.7) / 0.06));
    if (dust > 0) {
      const drift = compact ? 7 : 14;
      ctx.globalAlpha = dust;
      ctx.fillStyle = rgb(color);
      ctx.beginPath();
      for (let i = 0; i < N; i += 1) {
        const a = outCubic((t - 0.005 - P.leave[i]) / 0.2);
        const b = inOut((t - 0.36 - P.gather[i]) / 0.26);
        let x = lerp(P.sx[i], P.mx[i], a);
        let y = lerp(P.sy[i], P.my[i], a);
        // A slow, uneven drift while it floats.
        const float = a * (1 - b) * drift;
        if (float > 0) {
          x += Math.sin(t * 11 + P.phase[i]) * float;
          y += Math.cos(t * 8.5 + P.phase[i] * 1.3) * float;
        }
        // Drawn in towards its place in the logo, turning as it comes.
        if (b > 0) {
          const ox = x - P.dx[i];
          const oy = y - P.dy[i];
          const turn = P.swirl[i] * b;
          const c = Math.cos(turn);
          const s = Math.sin(turn);
          const r = 1 - b;
          x = P.dx[i] + (ox * c - oy * s) * r;
          y = P.dy[i] + (ox * s + oy * c) * r;
        }
        const size = P.size[i];
        ctx.rect(x - size / 2, y - size / 2, size, size);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The logo itself comes in over the dust, then rises into the navigation
    // bar. The bar's own logo is hidden until it lands, then takes its place
    // (the same image at the same size, so the swap does not show).
    const solidLogo = smooth((t - 0.68) / 0.07);
    // It waits a moment first, so "Introducing" can be read (below).
    const move = inOut((t - 0.8) / 0.15);
    const landed = move >= 1;
    const x = lerp(center.x, home.x, move);
    const y = lerp(center.y, home.y, move);
    const w = lerp(center.w, home.w, move);
    logo.style.opacity = landed ? '0' : solidLogo.toFixed(3);
    navLogo.style.opacity = landed ? '' : '0';
    logo.style.transform = `translate3d(${(x - home.x).toFixed(2)}px, ${(y - home.y).toFixed(2)}px, 0) scale(${(w / home.w).toFixed(4)})`;

    // "Introducing" gathers from the dust with the logo and turns solid with
    // it a little ahead, holds long enough to be read, then lifts away just
    // before the logo moves up into the bar.
    const solidHello = smooth((t - 0.66) / 0.05);
    const goneHello = smooth((t - 0.785) / 0.025);
    helloLabel.style.opacity = (solidHello * (1 - goneHello)).toFixed(3);
    helloLabel.style.transform = `translate3d(${helloAt.x.toFixed(1)}px, ${(helloAt.y - goneHello * 10).toFixed(1)}px, 0)`;
  }

  // The stage's colour: the first green, giving way to off-white (bg), which
  // stays; its soft light-green glows fade in with lit.
  function paint() {
    stage.style.setProperty('--ab-bg', rgb(mix(GREEN, PAPER, bg)));
    stage.style.setProperty('--ab-lit', lit.toFixed(3));
  }

  // The gallery ---------------------------------------------------------------------
  // After the entrance, v counts screens of scroll. The green deepens and the
  // copy rises in; the panels appear far off; then the camera travels forward
  // through them, and the copy holds alone for a moment before the section
  // moves on.

  // The pointer, smoothed: -1 to 1 across and down the screen.
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let pointerFrame = 0;
  let fly = 0; // the camera's journey, 0 to 1
  let reveal = 0; // the panels appearing, 0 to 1

  function renderGallery(force = false) {
    if (!ready) return;
    const v = S.u - INTRO;
    if (v === lastV && !force) return;
    lastV = v;

    // The lit forest green, after the logo has settled into the bar.
    const nextLit = smooth(v / 0.42);
    if (nextLit !== lit) {
      lit = nextLit;
      paint();
    }

    // The copy, line by line, held for the rest of the section.
    const gap = lines.length > 1 ? 0.3 / (lines.length - 1) : 0;
    lines.forEach((line, i) => {
      const r = smooth((v - 0.14 - i * gap) / 0.22);
      line.style.opacity = r.toFixed(3);
      line.style.transform = r >= 1 ? '' : `translate3d(0, ${((1 - r) * 105).toFixed(1)}%, 0)`;
    });

    reveal = smooth((v - 0.22) / 0.5);
    // Linear through the middle, easing at either end.
    const p = clamp((v - DEEPEN) / FLY);
    fly = lerp(p, inOut(p), 0.35);
    stage.style.setProperty('--ab-fly', fly.toFixed(3));
    renderCards();
  }

  // Each panel: projected from its point in space, faded in from the
  // distance and out as it passes the camera, softened by depth of field and
  // moved by the pointer. They stay square to the screen.
  function renderCards() {
    // Panels start a little further back while they appear.
    const cam = lerp(CAM_FROM, CAM_TO, fly) - (1 - reveal) * 700;
    const focal = compact ? 640 : 900; // the camera's focal length, in px
    const spreadX = W * 0.5;
    const spreadY = H * 0.5;
    const blurScale = compact ? 0.5 : 1;
    cards.forEach(card => {
      const { spot, element } = card;
      const d = spot.z - cam; // distance in front of the camera
      const seen = smooth((FAR - d) / 950) * (1 - smooth((-d - 120) / 380)) * reveal;
      const on = seen > 0.002 && d > -focal * 0.75;
      element.toggleAttribute('data-on', on);
      if (!on) return;

      const s = focal / (focal + d); // its scale at this distance
      const size = s * spot.size;
      // Nearer panels answer the pointer more.
      const x = spot.x * spreadX * s + pointer.x * 36 * s;
      const y = spot.y * spreadY * s + pointer.y * 22 * s;
      // Behind the copy it stays faint, so the words read clearly over it;
      // it brightens as it clears them on its way to the corner.
      const hw = (card.w * size) / 2;
      const hh = (card.h * size) / 2;
      const clearX = (Math.abs(W / 2 + x - copyBox.x) - (copyBox.hw - hw)) / (2 * hw);
      const clearY = (Math.abs(H / 2 + y - copyBox.y) - (copyBox.hh - hh)) / (2 * hh);
      const behind = 1 - clamp(Math.max(clearX, clearY));
      const shown = seen * (1 - behind * 0.6);
      // Depth of field: soft far off, and again as it rushes past.
      const blur = (clamp((d - 900) / 2000) * 5 + clamp((-d - 60) / 420) * 7) * blurScale;
      element.style.zIndex = String(Math.round(6000 - d));
      element.style.opacity = shown.toFixed(3);
      element.style.filter = blur > 0.35 ? `blur(${blur.toFixed(2)}px)` : '';
      element.style.transform =
        `translate3d(${(W / 2 + x - card.w / 2).toFixed(1)}px, ${(H / 2 + y - card.h / 2).toFixed(1)}px, 0) ` +
        `scale(${size.toFixed(4)})`; // square to the screen: no tilt
      // The light across its glass moves with its place and the pointer.
      element.style.setProperty('--ab-gx', ((x / W) * 1.4 + pointer.x * 0.35).toFixed(3));
    });
  }
  // The pointer eases towards where it is, while the panels are on screen.
  function followPointer() {
    pointerFrame = 0;
    pointer.x += (pointer.tx - pointer.x) * 0.08;
    pointer.y += (pointer.ty - pointer.y) * 0.08;
    renderCards();
    if (Math.abs(pointer.tx - pointer.x) > 0.002 || Math.abs(pointer.ty - pointer.y) > 0.002) {
      pointerFrame = requestAnimationFrame(followPointer);
    }
  }
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', event => {
      pointer.tx = (event.clientX / innerWidth) * 2 - 1;
      pointer.ty = (event.clientY / innerHeight) * 2 - 1;
      if (!pointerFrame && ready && reveal > 0 && fly < 1) pointerFrame = requestAnimationFrame(followPointer);
    }, { passive: true });
  }

  // The header is light over the first green and dark over the off-white,
  // with its dark logo (js/seo-transition.js asks).
  section.chromeLevel = () => 1 - bg;
  // The timeline ----------------------------------------------------------------------

  // One value, u, in screens of scroll: the entrance runs on t (0 to 1 over
  // its first INTRO screens), then the six points.
  gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: () => {
      S.t = clamp(S.u / INTRO);
      render();
      renderGallery();
    },
    scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: true },
  }).to(S, { u: TOTAL, duration: 1 });

  let refreshTimer = 0;
  const remeasure = () => {
    measure();
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 120);
  };
  new ResizeObserver(remeasure).observe(stage);
  recognition.addEventListener('rq-measured', remeasure);
  Promise.all([document.fonts.ready, logo.decode().catch(() => {})]).then(remeasure);
}
