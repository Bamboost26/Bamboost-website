// Services page: the pages that the magnifying glass passes over, one for each
// service (js/services-hero.js). Each is drawn once, to one canvas, in units
// from its middle, y down; SPAN units across. All of it is illustrative.
export const SPAN = 2.2;
const INK = '#123b22', MUTED = '#52664c', PALE = '#e6f1de', LINE = 'rgb(18 59 34 / 22%)', GREY = '#e3e8de', LIME = '#c8f65b', PAPER = '#f7f7f2', SAGE = '#b6d6a5';

function start(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  c.scale(size / SPAN, size / SPAN);
  c.translate(SPAN / 2, SPAN / 2);
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillRect(-SPAN, -SPAN, 2 * SPAN, 2 * SPAN);
  const box = (x, y, w, h, r, fill, stroke) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 0.005; c.stroke(); }
  };
  const words = (text, x, y, px, weight = 400, colour = INK, align = 'left') => {
    c.font = `${weight} ${px}px "Google Sans", system-ui, sans-serif`;
    c.fillStyle = colour;
    c.textAlign = align;
    c.fillText(text, x, y);
  };
  const dot = (x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); };
  box(-0.98, -0.78, 1.96, 1.56, 0.05, '#fff', LINE);
  return { canvas, c, box, words, dot };
}

// What the SEO pages share: a title along the top, and a few small drawings.
function sheet(size, title) {
  const on = start(size);
  const { c, box, words, dot } = on;
  words(title, -0.9, -0.67, 0.075, 500);
  words('Illustrative example', 0.9, -0.67, 0.04, 400, MUTED, 'right');
  c.fillStyle = LINE;
  c.fillRect(-0.98, -0.59, 1.96, 0.004);
  const stroke = (colour, width, path) => { c.beginPath(); path(); c.strokeStyle = colour; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
  return {
    ...on,
    stroke,
    tick: (x, y, r) => { dot(x, y, r, INK); stroke(LIME, r * 0.26, () => { c.moveTo(x - r * 0.42, y + r * 0.04); c.lineTo(x - r * 0.1, y + r * 0.36); c.lineTo(x + r * 0.46, y - r * 0.32); }); },
    shop: (x, y, r) => { dot(x, y, r, INK); box(x - r * 0.47, y - r * 0.44, r * 0.94, r * 0.36, r * 0.08, LIME); c.fillStyle = PAPER; c.fillRect(x - r * 0.39, y + r * 0.01, r * 0.78, r * 0.46); c.fillStyle = INK; c.fillRect(x - r * 0.1, y + r * 0.15, r * 0.2, r * 0.32); },
    pin: (x, y, r, fill, eye) => { c.beginPath(); c.arc(x, y - r * 1.5, r, Math.PI * 0.86, Math.PI * 0.14); c.quadraticCurveTo(x + r * 0.5, y - r * 0.6, x, y); c.quadraticCurveTo(x - r * 0.5, y - r * 0.6, x - r * 0.9, y - r * 1.08); c.fillStyle = fill; c.fill(); dot(x, y - r * 1.5, r * 0.4, eye); },
    lines: (x, y, widths, step = 0.055) => widths.forEach((w, i) => box(x, y + i * step, w, 0.02, 0.01, GREY)),
  };
}

// SEO: the three places to be found.
function seoPage(size) {
  const { canvas, c, box, words, dot, stroke, pin, lines } = sheet(size, 'Where customers search');
  ['Google Search', 'Google Maps', 'AI search'].forEach((name, i) => {
    const y = -0.32 + i * 0.42;
    box(-0.9, y - 0.18, 1.8, 0.36, 0.05, i === 1 ? '#f2f6ee' : PALE, i === 1 ? LINE : INK);
    dot(-0.5, y, 0.1, INK);
    if (i === 0) stroke(LIME, 0.016, () => { c.arc(-0.512, y - 0.012, 0.036, 0, 7); c.moveTo(-0.485, y + 0.015); c.lineTo(-0.458, y + 0.042); });
    if (i === 1) pin(-0.5, y + 0.055, 0.04, LIME, INK);
    if (i === 2) { c.beginPath(); c.moveTo(-0.5, y - 0.06); c.quadraticCurveTo(-0.49, y - 0.01, -0.44, y); c.quadraticCurveTo(-0.49, y + 0.01, -0.5, y + 0.06); c.quadraticCurveTo(-0.51, y + 0.01, -0.56, y); c.quadraticCurveTo(-0.51, y - 0.01, -0.5, y - 0.06); c.fillStyle = LIME; c.fill(); }
    words(name, -0.34, y - 0.045, 0.095, 600);
    words('Your business, found here', -0.34, y + 0.065, 0.055, 400, MUTED);
    lines(0.55, y - 0.04, [0.26, 0.18, 0.22], 0.05);
  });
  return canvas;
}

// Technical SEO: the code on one side, what it is checked for on the other.
function technicalPage(size) {
  const { canvas, box, words, dot, tick } = sheet(size, 'Website check');
  box(-0.9, -0.52, 0.86, 1.22, 0.045, INK);
  [0, 1, 2].forEach(i => dot(-0.83 + i * 0.05, -0.455, 0.014, SAGE));
  const code = [['<head>', 0, SAGE], ['<title>Your business', 1, PAPER], ['<meta description>', 1, PAPER], ['</head>', 0, SAGE], ['<script type="schema">', 0, LIME], ['"@type": "LocalBusiness"', 1, PAPER], ['"name": "Your business"', 1, PAPER], ['</script>', 0, LIME], ['<main>', 0, SAGE], ['<h1>', 1, PAPER], ['</main>', 0, SAGE]];
  code.forEach(([text, deep, colour], i) => words(text, -0.83 + deep * 0.05, -0.36 + i * 0.097, 0.054, 400, colour));
  ['Speed', 'Core Web Vitals', 'Crawling', 'Indexing', 'Schema'].forEach((name, i) => {
    const y = -0.415 + i * 0.25;
    box(0.04, y - 0.105, 0.86, 0.21, 0.04, i === 1 ? PALE : '#f2f6ee', i === 1 ? INK : null);
    tick(0.16, y, 0.055);
    words(name, 0.26, y + 0.003, 0.072, 500);
  });
  return canvas;
}

// On-page SEO: a page being written to match the search.
function onPage(size) {
  const { canvas, c, box, words, tick, lines } = sheet(size, 'Page editor');
  words('Customers search for', -0.6, -0.48, 0.05, 400, MUTED);
  box(-0.6, -0.43, 1.02, 0.14, 0.07, '#fff', INK);
  words('interior designers near me', -0.53, -0.357, 0.062, 400);
  words('Page title', -0.6, -0.2, 0.05, 400, MUTED);
  box(-0.6, -0.15, 1.02, 0.15, 0.03, PALE, INK);
  words('Interior designers near you', -0.55, -0.072, 0.066, 600);
  tick(0.5, -0.075, 0.045);
  words('Main heading', -0.6, 0.09, 0.05, 400, MUTED);
  box(-0.6, 0.14, 1.02, 0.15, 0.03, PALE, INK);
  words('Your interior designers', -0.55, 0.218, 0.07, 600);
  tick(0.5, 0.215, 0.045);
  words('Content and internal links', -0.6, 0.38, 0.05, 400, MUTED);
  lines(-0.6, 0.44, [1.0, 0.9, 0.96]);
  words('See our recent projects', -0.6, 0.65, 0.056, 500);
  c.fillStyle = INK;
  c.fillRect(-0.6, 0.684, 0.6, 0.005);
  lines(0.66, -0.4, [0.22, 0.16, 0.2, 0.12]);
  lines(-0.88, -0.4, [0.16, 0.12, 0.15, 0.1]);
  return canvas;
}

// Off-page SEO: other websites pointing to yours.
function offPage(size) {
  const { canvas, c, box, words, stroke, shop } = sheet(size, 'Who links to you');
  const sites = [['Local news', -0.62, -0.4], ['Trade magazine', 0.6, -0.42], ['Partner site', -0.64, 0.48], ['Industry blog', 0.6, 0.5]];
  sites.forEach(([, x, y]) => {
    stroke(INK, 0.01, () => { c.moveTo(x, y); c.lineTo(x * 0.5, 0.04 + (y - 0.04) * 0.42); });
    stroke(SAGE, 0.01, () => { c.moveTo(x * 0.5, 0.04 + (y - 0.04) * 0.42); c.lineTo(0, 0.04); });
  });
  sites.forEach(([name, x, y]) => {
    box(x - 0.29, y - 0.12, 0.58, 0.24, 0.04, '#f2f6ee', LINE);
    words(name, x, y - 0.03, 0.066, 500, INK, 'center');
    words('links to you', x, y + 0.055, 0.045, 400, MUTED, 'center');
  });
  box(-0.4, -0.16, 0.8, 0.4, 0.06, PALE, INK);
  shop(-0.27, 0.04, 0.085);
  words('Your business', -0.15, 0.005, 0.078, 600);
  words('Trusted by others', -0.15, 0.095, 0.05, 400, MUTED);
  return canvas;
}

// Local SEO: the map, and the business on it.
function localPage(size) {
  const { canvas, c, box, words, dot, stroke, shop, pin } = sheet(size, 'Google Maps');
  c.save();
  c.beginPath();
  c.roundRect(-0.9, -0.53, 1.8, 1.24, 0.045);
  c.clip();
  c.fillStyle = PALE;
  c.fillRect(-0.9, -0.53, 1.8, 1.24);
  c.fillStyle = '#cfe3c3';
  c.beginPath(); c.ellipse(0.62, -0.36, 0.34, 0.2, 0.3, 0, 7); c.fill();
  c.beginPath(); c.ellipse(-0.75, 0.5, 0.3, 0.24, 0, 0, 7); c.fill();
  const road = (w, ...p) => stroke('#fff', w, () => { c.moveTo(p[0], p[1]); c.bezierCurveTo(...p.slice(2)); });
  road(0.075, -1, -0.12, -0.4, -0.2, 0.2, 0.06, 1, -0.06);
  road(0.06, -0.42, -0.6, -0.3, -0.1, -0.5, 0.3, -0.34, 0.8);
  road(0.06, 0.34, -0.6, 0.2, -0.2, 0.5, 0.3, 0.4, 0.8);
  road(0.035, -1, 0.34, -0.4, 0.22, 0.3, 0.42, 1, 0.3);
  road(0.035, -1, -0.4, -0.5, -0.34, 0.1, -0.46, 1, -0.2);
  c.restore();
  [[-0.66, -0.2], [0.62, 0.14], [0.14, -0.4]].forEach(([x, y]) => pin(x, y, 0.035, '#8fab83', PALE));
  pin(-0.06, -0.04, 0.085, INK, LIME);
  // Its card.
  box(-0.52, 0.04, 1.06, 0.5, 0.05, '#fff', INK);
  shop(-0.38, 0.17, 0.08);
  words('Your business', -0.26, 0.14, 0.088, 600);
  words('Interior designer, near you', -0.26, 0.235, 0.052, 400, MUTED);
  [['Call', -0.45, INK, PAPER], ['Directions', -0.14, null, INK], ['Reviews', 0.18, null, INK]].forEach(([t, x, fill, ink]) => { box(x, 0.35, 0.28, 0.115, 0.0575, fill, INK); words(t, x + 0.14, 0.409, 0.048, 500, ink, 'center'); });
  dot(-0.06, -0.04, 0.012, INK);
  return canvas;
}

// AI SEO: a question put to an assistant, and who it names.
function aiPage(size) {
  const { canvas, c, box, words, dot, shop, lines } = sheet(size, 'AI assistant');
  box(-0.66, -0.5, 1.46, 0.2, 0.1, INK);
  words('Which interior designer is near me?', -0.57, -0.397, 0.072, 400, PAPER);
  dot(-0.8, -0.1, 0.07, SAGE);
  c.beginPath(); c.moveTo(-0.8, -0.145); c.quadraticCurveTo(-0.792, -0.108, -0.755, -0.1); c.quadraticCurveTo(-0.792, -0.092, -0.8, -0.055); c.quadraticCurveTo(-0.808, -0.092, -0.845, -0.1); c.quadraticCurveTo(-0.808, -0.108, -0.8, -0.145); c.fillStyle = INK; c.fill();
  words('One to consider near you is', -0.66, -0.15, 0.064, 400, MUTED);
  box(-0.66, -0.07, 1.16, 0.32, 0.05, PALE, INK);
  shop(-0.52, 0.09, 0.085);
  words('Your business', -0.39, 0.05, 0.095, 600);
  words('Answers, schema and mentions', -0.39, 0.155, 0.052, 400, MUTED);
  words('Source', -0.66, 0.37, 0.05, 400, MUTED);
  box(-0.47, 0.315, 0.56, 0.11, 0.055, '#fff', INK);
  words('yourbusiness.com', -0.19, 0.372, 0.052, 500, INK, 'center');
  lines(-0.66, 0.5, [1.2, 1.06, 0.8]);
  return canvas;
}

function websitePage(size) {
  const { canvas, c, box, words, dot } = start(size);
  // The browser.
  [0, 1, 2].forEach(i => dot(-0.9 + i * 0.05, -0.71, 0.014, SAGE));
  box(-0.7, -0.75, 1.1, 0.08, 0.04, '#eef2ea');
  words('yourbusiness.com', -0.65, -0.709, 0.042, 400, MUTED);
  c.fillStyle = LINE;
  c.fillRect(-0.98, -0.642, 1.96, 0.004);
  // The page.
  words('Your business', -0.88, -0.56, 0.058, 600);
  ['Home', 'Services', 'Contact'].forEach((t, i) => words(t, 0.3 + i * 0.21, -0.56, 0.042, 400, MUTED));
  words('A website', -0.1, -0.36, 0.135, 500);
  words('built to rank', -0.1, -0.215, 0.135, 500);
  words('Fast, mobile-first and SEO-ready', -0.1, -0.085, 0.05, 400, MUTED);
  box(-0.1, -0.02, 0.36, 0.115, 0.0575, INK);
  words('Call now', 0.08, 0.0395, 0.05, 500, PAPER, 'center');
  box(0.29, -0.02, 0.36, 0.115, 0.0575, null, INK);
  words('Directions', 0.47, 0.0395, 0.05, 500, INK, 'center');
  // Its picture: hills and a low sun.
  c.save();
  c.translate(-1.08, 0);
  c.beginPath();
  c.roundRect(0.2, -0.46, 0.68, 0.6, 0.04);
  c.clip();
  c.fillStyle = PALE;
  c.fillRect(0.2, -0.46, 0.68, 0.6);
  dot(0.68, -0.24, 0.085, LIME);
  const hill = (colour, pts) => { c.beginPath(); c.moveTo(0.2, 0.2); c.lineTo(0.2, pts[0]); c.bezierCurveTo(0.38, pts[1], 0.6, pts[2], 0.88, pts[3]); c.lineTo(0.88, 0.2); c.fillStyle = colour; c.fill(); };
  hill(SAGE, [-0.12, -0.34, 0.04, -0.2]);
  hill('#5A7F3A', [0.02, -0.02, -0.2, 0]);
  hill(INK, [0.1, -0.06, 0.16, 0.04]);
  c.restore();
  ['Services', 'Reviews', 'Find us'].forEach((t, i) => {
    const x = -0.88 + i * 0.6;
    box(x, 0.24, 0.56, 0.38, 0.035, '#f2f6ee');
    dot(x + 0.08, 0.33, 0.035, [SAGE, LIME, SAGE][i]);
    words(t, x + 0.15, 0.333, 0.052, 500);
    [0.44, 0.36, 0.4].forEach((w, k) => box(x + 0.05, 0.43 + k * 0.055, w, 0.02, 0.01, GREY));
  });
  words('Illustrative example', 0.9, -0.709, 0.042, 400, MUTED, 'right');
  return canvas;
}

function adsPage(size) {
  const { canvas, c, box, words, dot } = start(size);
  words('Google Ads', -0.9, -0.67, 0.075, 500);
  words('Illustrative example', 0.9, -0.67, 0.04, 400, MUTED, 'right');
  c.fillStyle = LINE;
  c.fillRect(-0.98, -0.59, 1.96, 0.004);
  // The advert.
  box(-0.9, -0.53, 1.8, 0.4, 0.05, PALE, INK);
  dot(-0.79, -0.33, 0.065, INK);
  box(-0.82, -0.359, 0.06, 0.023, 0.006, LIME);
  c.fillStyle = PAPER;
  c.fillRect(-0.815, -0.33, 0.05, 0.03);
  words('Sponsored', -0.68, -0.455, 0.045, 600);
  words('yourbusiness.com', -0.43, -0.455, 0.042, 400, MUTED);
  words('Your business', -0.68, -0.345, 0.1, 600);
  words('Call today or visit us', -0.68, -0.225, 0.055, 400, MUTED);
  box(0.52, -0.39, 0.3, 0.12, 0.06, INK);
  words('Call', 0.67, -0.328, 0.055, 500, PAPER, 'center');
  // The campaigns.
  words('Campaigns', -0.9, -0.04, 0.055, 600);
  ['Search', 'Maps', 'Shopping'].forEach((t, i) => {
    const y = 0.09 + i * 0.16;
    box(-0.9, y - 0.03, 0.11, 0.06, 0.03, INK);
    dot(-0.82, y, 0.021, LIME);
    words(t, -0.74, y + 0.002, 0.06, 500);
    words('Active', -0.24, y + 0.002, 0.045, 400, MUTED, 'right');
    c.fillStyle = LINE;
    c.fillRect(-0.9, y + 0.075, 0.7, 0.003);
  });
  [0.52, 0.4].forEach((w, i) => box(-0.9, 0.58 + i * 0.06, w, 0.022, 0.011, GREY));
  // What they bring: a shape, not a figure.
  box(-0.08, -0.07, 0.98, 0.76, 0.045, '#f2f6ee');
  words('Calls and enquiries', 0, 0.02, 0.062, 600);
  [0.2, 0.34, 0.48, 0.62].forEach(y => { c.fillStyle = 'rgb(18 59 34 / 10%)'; c.fillRect(0, y, 0.82, 0.003); });
  const line = () => { c.beginPath(); c.moveTo(0, 0.56); c.bezierCurveTo(0.16, 0.56, 0.2, 0.46, 0.34, 0.45); c.bezierCurveTo(0.5, 0.44, 0.52, 0.28, 0.78, 0.18); };
  line();
  c.lineTo(0.78, 0.62);
  c.lineTo(0, 0.62);
  c.fillStyle = 'rgb(182 214 165 / 55%)';
  c.fill();
  line();
  c.strokeStyle = INK;
  c.lineWidth = 0.014;
  c.lineCap = 'round';
  c.stroke();
  dot(0.78, 0.18, 0.032, INK);
  dot(0.78, 0.18, 0.016, LIME);
  return canvas;
}

// In the order of the page's services, after the search page itself; and where
// the glass looks on each, at first and at last.
export const BOARDS = [
  { draw: seoPage, look: [[-0.12, -0.32], [-0.1, 0.1]] },
  { draw: technicalPage, look: [[-0.42, -0.1], [0.4, -0.08]] },
  { draw: onPage, look: [[-0.14, -0.3], [-0.1, 0.06]] },
  { draw: offPage, look: [[0.48, -0.34], [0.04, 0.04]] },
  { draw: localPage, look: [[-0.08, -0.16], [0.0, 0.22]] },
  { draw: aiPage, look: [[-0.1, -0.34], [-0.1, 0.1]] },
  { draw: websitePage, look: [[0.04, -0.42], [0.27, -0.2]] },
  { draw: adsPage, look: [[-0.36, -0.33], [0.37, 0.24]] },
];