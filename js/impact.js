// Section 06, Results & Impact.
// One GSAP timeline, scrubbed by ScrollTrigger, drives a single value `u`
// (in screens of scroll); render(u) is a pure function of it, so everything
// reverses exactly.
//
//   0 – 0.8   the section rises over Section 05 in full forest green, the
//             heading rising in the middle of the screen
//   0.8       the stage pins (where the composition is taller than the screen,
//             it first scrolls on until its lower edge meets the bottom of the
//             screen; the times below count from there)
//   0.85      the green closes into the panel's rectangle, the off-white
//             appearing around it, and the heading moves into the panel
//   1.75      the heading, held a moment, leaves upward through its masks
//   each result k (from 2.2 + 1.1k): its number rises into the panel in
//             off-white at a large size, the heading and description follow
//             in staggered masks and the growth curve draws on to its next point;
//             it then travels (FLIP) down into its own column, shrinking and
//             turning forest green, while the next result arrives
//   6.65      the curve reaches its last point, "Real businesses. Real
//             growth." and the case studies link rise in the panel, and the
//             01 / 04 counter, its work done, fades away
//   7.6       the pin releases
//
// Every result's column is laid out from the start: the travel only ever
// moves things with transforms, so nothing reflows. With reduced motion (or
// without GSAP) the section stays in its final composition (impact.css).

const clamp = value => Math.min(1, Math.max(0, value));
const smooth = value => {
  const v = clamp(value);
  return v * v * (3 - 2 * v);
};
const inOut = value => {
  const v = clamp(value);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;

const PAPER = [247, 247, 242];
const SAGE = [182, 214, 165]; // #b6d6a5, the description on the panel
const FOREST = [18, 59, 34]; // #123b22, a result at home on the off-white
const MUTED = [82, 102, 76]; // #52664c, its description there

const ENTER = 0.8; // screens of scroll before the stage pins
const SHRINK_AT = 0.85; // the full-screen green starts to close into the panel…
const SHRINK = 0.65; // …taking this long, the heading moving with it
const HEAD_OUT = 1.75; // the heading, held in the panel, starts to leave…
const HEAD_GO = 0.35; // …taking this long
const FIRST = 2.2; // the first result arrives
const STEP = 1.1; // one result to the next
const IN = 0.4; // a result's reveal
const TRAVEL_AT = 0.78; // after its arrival, a result leaves for its column…
const TRAVEL = 0.6; // …taking this long
const SETTLED = FIRST + 3 * STEP + TRAVEL_AT + TRAVEL; // the last result is home
const FINAL = FIRST + 3 * STEP + TRAVEL_AT + 0.4; // the closing statement
const END = FINAL + 0.95;
const PACE = 0.65; // once pinned, the real scroll for each screen above

// The graph: a growth curve across the whole panel, low under the heading on
// the left and rising to the right. It draws itself a stage at a time, as each
// result arrives and with the closing statement, a point appearing as it
// reaches each milestone.
const DRAW_AT = [0, 1, 2, 3].map(k => FIRST + k * STEP + 0.05).concat(FINAL);
const DRAW = 0.55; // one stage of the line

// The curve, across the whole panel: start, two handles, end, as fractions of
// its width and of its height above the foot line. It runs along the panel's
// foot, below the text on the left, climbs only on the right half, where
// nothing is written, and ends in the top right corner, where the panel's
// rounded edge trims it.
const CURVE = [[0, 1], [0.58, 1], [0.82, 0.86], [1, 0]];
// Where each milestone point sits (and appears), as a share of the line's
// length; the last is set by layoutGraph, far enough from the corner that the
// rounded edge never trims it.
const DOTS = [0.2, 0.4, 0.6, 0.8, 0.95];
const CORNER_CLEAR = 30; // px from the top right corner to the last point

// Lays the curve out in the graph's own pixels (its viewBox matches its box),
// so it spans the panel at any size while the points stay round and the same
// size.
function layoutGraph(graph) {
  const w = Math.max(1, graph.clientWidth || graph.getBoundingClientRect().width);
  const h = Math.max(1, graph.clientHeight || graph.getBoundingClientRect().height);
  const foot = h - (parseFloat(getComputedStyle(graph).getPropertyValue('--im-graph-foot')) || 16);
  graph.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
  graph.setAttribute('preserveAspectRatio', 'none');
  const [a, b, c, d] = CURVE.map(([x, y]) => `${(x * w).toFixed(1)} ${(y * foot).toFixed(1)}`);
  const curve = `M${a}C${b} ${c} ${d}`;
  const line = graph.querySelector('.im-line');
  line.setAttribute('d', curve);
  graph.querySelector('.im-area').setAttribute('d', `${curve}V${h.toFixed(1)}H0Z`);
  graph.querySelector('.im-reveal').setAttribute('height', h.toFixed(1));
  const length = line.getTotalLength();
  // Measured back along the line from the corner, which is its end.
  DOTS[DOTS.length - 1] = Math.max(DOTS[DOTS.length - 2] + 0.05, 1 - CORNER_CLEAR / length);
  graph.querySelectorAll('.im-points circle').forEach((dot, i, all) => {
    const p = line.getPointAtLength(length * DOTS[i]);
    dot.setAttribute('cx', p.x.toFixed(1));
    dot.setAttribute('cy', p.y.toFixed(1));
    dot.setAttribute('r', i === all.length - 1 ? '5.5' : '4.5');
  });
  return length;
}
const section = document.getElementById('impact');
const { gsap, ScrollTrigger } = window;
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
if (section && gsap && ScrollTrigger && motion.matches) start();
else if (section) {
  section.chromeLevel = () => 0; // off-white: the header is dark
  // Without motion the curve is simply shown whole.
  const graph = section.querySelector('.im-graph');
  const reveal = graph.querySelector('.im-reveal');
  const show = () => { layoutGraph(graph); reveal.setAttribute('width', String(graph.clientWidth)); };
  show();
  new ResizeObserver(show).observe(graph);
}

function start() {
  gsap.registerPlugin(ScrollTrigger);
  section.setAttribute('data-im-live', '');

  const stage = section.querySelector('.im-stage');
  const inner = section.querySelector('.im-inner');
  const panel = section.querySelector('.im-panel');
  const count = section.querySelector('.im-count');
  const countNow = section.querySelector('.im-count-now');
  const headLines = [...section.querySelectorAll('.im-head .im-mask > span')];
  const closing = [...section.querySelectorAll('.im-statement .im-mask > span')];
  const cta = section.querySelector('.im-cta');
  const compactQuery = matchMedia('(max-width: 56rem)');

  const line = section.querySelector('.im-line');
  const reveal = section.querySelector('.im-reveal');
  const dots = [...section.querySelectorAll('.im-points circle')];
  let lineLength = line.getTotalLength();
  let lastDrawn = -1;

  const items = [...section.querySelectorAll('.im-result')].map(li => ({
    li,
    num: li.querySelector('.im-num'),
    numText: li.querySelector('.im-num > span'),
    body: li.querySelector('.im-body'),
    metric: li.querySelector('.im-metric'),
    metricText: li.querySelector('.im-metric > span'),
    desc: li.querySelector('.im-desc'),
    descText: li.querySelector('.im-desc > span'),
    f: null, // the offset and scale of its featured place in the panel
  }));

  const gallery = document.getElementById('services-gallery');
  const S = { p: 0 }; // the timeline's progress, 0 to 1
  let extra = 0; // how far the stage runs past the bottom of the screen, in screens
  let ready = false;

  // The full-screen green: one layer behind the content, clipped from the
  // whole screen down to the panel's rectangle (the panel itself is then
  // see-through, so the two are one surface).
  const head = section.querySelector('.im-head');
  const cover = document.createElement('div');
  cover.className = 'im-cover';
  cover.setAttribute('aria-hidden', 'true');
  stage.prepend(cover);
  let full = null; // the cover's insets and corners, full screen and as the panel
  const headMasks = [...head.querySelectorAll('.im-mask')];
  const graph = section.querySelector('.im-graph');
  let headMove = { x: 0, d: [0, 0], y: 0, s: 1 }; // the heading's offset to the middle of the screen
  let chrome = 0;
  section.chromeLevel = () => chrome; // the header turns light over the green
  const topBar = document.getElementById('top-bar');
  const headerMiddle = () => (topBar ? topBar.offsetHeight / 2 : 40);
  let lastCount = '';

  // Measuring ------------------------------------------------------------------------

  function measure() {
    // The stage may be taller than the screen: it scrolls on until the
    // results sit a little above the bottom of the screen, then pins there.
    const H = innerHeight;
    head.style.transform = '';
    const tall = stage.offsetHeight;
    const resultsBottom = section.querySelector('.im-results').getBoundingClientRect().bottom
      - stage.getBoundingClientRect().top;
    const reach = Math.min(tall, resultsBottom + Math.min(28, H * 0.03));
    // …but never so far that the panel's top goes under the navigation bar.
    const navBottom = (document.querySelector('#top-bar .btn-pill')?.getBoundingClientRect().bottom ?? 0) + 12;
    const panelTop = panel.getBoundingClientRect().top - stage.getBoundingClientRect().top;
    const lift = Math.max(0, Math.min(reach - H, panelTop - navBottom));
    stage.style.top = `${-lift}px`;
    extra = lift / H;
    section.style.height = `${Math.round(H + lift + (END - ENTER) * PACE * H)}px`;

    // The cover: from the section's top to the bottom of the screen once
    // pinned, with the section's rounded top, down to the panel's box.
    const st = stage.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    const sectionRadius = parseFloat(getComputedStyle(section).borderTopLeftRadius) || 0;
    full = {
      from: [0, 0, Math.max(0, tall - lift - H), 0],
      to: [box.top - st.top, st.right - box.right, st.bottom - box.bottom, box.left - st.left],
      r: sectionRadius,
      pr: parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0,
    };
    // The heading starts in the middle of the screen, a little larger, each
    // line centred (it scales from its left edge; each line's mask slides
    // across so its text is centred, then back as it settles in the panel).
    headMasks.forEach(m => { m.style.transform = ''; });
    const hb = head.getBoundingClientRect();
    const textWidths = headLines.map(line => {
      const range = document.createRange();
      range.selectNodeContents(line);
      return range.getBoundingClientRect().width;
    });
    const widest = Math.max(...textWidths);
    const s = compactQuery.matches ? 1 : Math.max(1, Math.min(1.2, (st.width * 0.86) / widest));
    const headLeft = hb.left - st.left;
    // The heading line travels from the middle of the screen to the panel's
    // left; every other line (the subheading) is centred under it (`d`, its
    // offset from the heading's left) until the panel, where it comes to the
    // heading's left edge.
    headMove = {
      y: lift + H / 2 - (hb.top - st.top + hb.height / 2),
      s,
      x: (st.width / 2 - (textWidths[0] * s) / 2 - headLeft) / s,
      d: textWidths.map(w => (textWidths[0] - w) / 2),
    };

    items.forEach(it => {
      it.num.style.transform = '';
      it.body.style.transform = '';
    });

    const W = document.documentElement.clientWidth;
    const compact = compactQuery.matches;
    const p = panel.getBoundingClientRect();
    const padX = compact ? 20 : Math.min(56, Math.max(24, W * 0.035));
    const padY = compact ? 32 : 36; // clear of the curve along the panel's foot
    const room = (compact ? 0.56 : 0.46) * p.width - padX;
    const target = compact
      ? Math.min(W * 0.15, p.height * 0.3, 72)
      : Math.min(W * 0.11, p.height * 0.42, 176);

    items.forEach(it => {
      const n = it.num.getBoundingClientRect();
      const b = it.body.getBoundingClientRect();
      const font = parseFloat(getComputedStyle(it.num).fontSize);
      let sn = Math.max(1, Math.min(target / font, room / n.width));
      let sb = compact ? 1 : Math.max(1, Math.min(1.35, room / b.width));
      const gap = compact ? 8 : 16;
      let group = n.height * sn + gap + b.height * sb;
      const fit = (p.height - 2 * padY) / group;
      if (fit < 1) {
        sn = Math.max(1, sn * fit);
        sb = Math.max(1, sb * fit);
        group = n.height * sn + gap + b.height * sb;
      }
      const top = p.top + Math.max(padY, (p.height - group) / 2);
      const left = p.left + padX;
      it.f = {
        nx: left - n.left,
        ny: top - n.top,
        ns: sn,
        bx: left - b.left,
        by: top + n.height * sn + gap - b.top,
        bs: sb,
      };
    });
    lineLength = layoutGraph(graph);
    lastDrawn = -1; // redraw the curve at its new size
    ready = true;
    render();
  }

  // Drawing --------------------------------------------------------------------------

  function mask(el, r) {
    el.style.transform = r >= 1 ? '' : `translate3d(0, ${((1 - r) * 105).toFixed(2)}%, 0)`;
  }

  function render() {
    if (!ready) return;
    // `scrolled` counts screens from the start; `u`, the sequence's clock,
    // leaves out the extra scroll of a stage taller than the screen.
    const scrolled = S.p * (ENTER + (END - ENTER) * PACE + extra);
    const past = scrolled - extra;
    const u = past > ENTER ? ENTER + (past - ENTER) / PACE : past;

    // The section comes in full green, the heading rising in the middle of
    // the screen; the green then closes into the panel, the heading moving
    // with it, and the heading leaves upward before the first result arrives.
    // After the service cards, the heading is already on screen: it is the
    // one on the Local SEO card's back (js/services-gallery.js), which hands
    // over to it once the card fills the screen. It then simply stays in the
    // middle of the screen while the section rises under it, with no rise of
    // its own; the subheading still comes up out of its mask.
    // (Which of the two shows is set in services-gallery.css.)
    const linked = gallery && gallery.hasAttribute('data-gallery-pinned');
    headLines.forEach((line, i) => {
      const out = smooth((u - HEAD_OUT - i * 0.08) / HEAD_GO);
      if (out > 0) line.style.transform = `translate3d(0, ${(-out * 105).toFixed(2)}%, 0)`;
      else if (i === 0 && linked) line.style.transform = '';
      else mask(line, smooth((scrolled - 0.4 - i * 0.08) / 0.35));
    });
    const e = 1 - inOut((u - SHRINK_AT) / SHRINK); // 1: full screen, 0: the panel
    const inset = full.from.map((a, i) => lerp(full.to[i], a, e).toFixed(1));
    const rTop = lerp(full.pr, full.r, e).toFixed(1);
    const rBottom = lerp(full.pr, 0, e).toFixed(1);
    cover.style.clipPath = `inset(${inset.join('px ')}px round ${rTop}px ${rTop}px ${rBottom}px ${rBottom}px)`;
    // The green glass finish (impact.css) comes in as the green settles into the panel.
    section.style.setProperty('--im-glass', (1 - e).toFixed(3));
    // Until the stage pins, hold the heading in the middle of the screen.
    const hold = linked ? Math.max(0, stage.getBoundingClientRect().top + extra * innerHeight) : 0;
    head.style.transform = e <= 0 ? ''
      : `translate3d(0, ${(headMove.y * e - hold).toFixed(1)}px, 0) translateY(-50%) scale(${lerp(1, headMove.s, e).toFixed(4)})`;
    // The subheading stays centred under the heading while the green is
    // large, then, as the green settles into the panel, lines up with the
    // heading's left edge.
    const centred = smooth(e / 0.4);
    headMasks.forEach((m, i) => {
      const x = headMove.x * e + headMove.d[i] * centred;
      m.style.transform = Math.abs(x) < 0.05 ? '' : `translate3d(${x.toFixed(1)}px, 0, 0)`;
    });
    graph.style.opacity = e > 0 ? (1 - e).toFixed(3) : '';
    // The header is light while the green fills the screen, dark once it has
    // settled into the panel and the off-white shows around it.
    chrome = e;

    // The results, each featured, then home in its column.
    let current = 0;
    items.forEach((it, k) => {
      const s = FIRST + k * STEP;
      if (u >= s) current = k;
      const m = inOut((u - s - TRAVEL_AT) / TRAVEL);
      const f = it.f;
      const back = 1 - m;
      it.num.style.transform = m >= 1 ? '' : `translate3d(${(f.nx * back).toFixed(2)}px, ${(f.ny * back).toFixed(2)}px, 0) scale(${lerp(f.ns, 1, m).toFixed(4)})`;
      it.body.style.transform = m >= 1 ? '' : `translate3d(${(f.bx * back).toFixed(2)}px, ${(f.by * back).toFixed(2)}px, 0) scale(${lerp(f.bs, 1, m).toFixed(4)})`;
      mask(it.numText, smooth((u - s) / IN));
      mask(it.metricText, smooth((u - s - 0.1) / IN));
      mask(it.descText, smooth((u - s - 0.18) / IN));
      // Light while featured on the green panel, forest as it settles into
      // its column on the off-white.
      const tone = smooth((m - 0.42) / 0.45);
      it.num.style.color = tone >= 1 ? '' : mix(PAPER, FOREST, tone);
      it.metric.style.color = tone >= 1 ? '' : mix(PAPER, FOREST, tone);
      it.desc.style.color = tone >= 1 ? '' : mix(SAGE, MUTED, tone);
      it.li.style.setProperty('--im-divider', smooth((u - s - TRAVEL_AT - 0.3) / 0.4).toFixed(3));
    });

    const label = String(current + 1).padStart(2, '0');
    if (label !== lastCount) {
      countNow.textContent = label;
      lastCount = label;
    }
    // The counter comes in with the first result and goes once the last is home.
    const counting = smooth((u - FIRST + 0.1) / 0.3) * (1 - smooth((u - SETTLED) / 0.25));
    count.style.opacity = counting.toFixed(3);

    // The graph: the line draws on a stage at a time, the fill beneath it
    // follows its tip, and each milestone's point appears as the line reaches it.
    let drawn = 0;
    DRAW_AT.forEach(at => { drawn += smooth((u - at) / DRAW); });
    drawn /= DRAW_AT.length;
    if (Math.abs(drawn - lastDrawn) > 0.0005) {
      lastDrawn = drawn;
      line.style.setProperty('--im-draw', (1 - drawn).toFixed(4));
      const tip = drawn > 0 ? line.getPointAtLength(drawn * lineLength).x : 0;
      reveal.setAttribute('width', tip.toFixed(1));
      dots.forEach((dot, k) => {
        const pop = smooth((drawn - DOTS[k] + 0.035) / 0.035); // full as the line arrives
        dot.style.opacity = pop.toFixed(3);
        dot.style.transform = pop >= 1 ? '' : `scale(${pop.toFixed(3)})`;
      });
    }

    // The closing statement and the link.
    closing.forEach((line, i) => mask(line, smooth((u - FINAL - i * 0.12) / 0.4)));
    cta.style.visibility = u > FINAL + 0.24 ? '' : 'hidden';
  }

  // The timeline ----------------------------------------------------------------------

  gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: render,
    scrollTrigger: {
      trigger: section,
      start: `top ${Math.round(ENTER * 100)}%`,
      end: 'bottom bottom',
      scrub: true,
    },
  }).to(S, { p: 1, duration: 1 });
  // The heading is held in the middle of the screen from before the timeline
  // starts, so draw on every scroll, not only as its progress changes.
  let drawQueued = false;
  addEventListener('scroll', () => {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(() => { drawQueued = false; render(); });
  }, { passive: true });

  let refreshTimer = 0;
  const remeasure = () => {
    measure();
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 120);
  };
  new ResizeObserver(remeasure).observe(inner);
  document.fonts.ready.then(remeasure);
}
