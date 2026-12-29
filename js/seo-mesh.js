// The living background of the green screens: a fine wireframe grid that
// floats like fabric under water. The grid is real geometry: every vertex is
// displaced each frame by a smooth procedural noise field (long waves that
// travel diagonally, a slow domain warp, and a few drifting vortices that
// twist the mesh around them), then the lines are redrawn on a canvas.
// Every term turns a whole number of times per PERIOD, so the motion loops
// without a seam. GSAP's ticker drives the clock, so the mesh keeps moving when
// scrolling stops; scroll only adds a gentle parallax (setScroll).

const TAU = Math.PI * 2;
const PERIOD = 90; // seconds for one seamless loop
const WORLD = 1600; // the field is designed for a 1600-unit-wide screen
const SPACING = 76; // grid cell, world units
const DETAIL = 6; // vertices per cell edge: enough for smooth curves
const PARALLAX = 0.14; // of the viewport height, per unit of transition progress
const LINE = 'rgba(182, 214, 165, 0.14)';

// Travelling waves: kx, ky (per world unit), amplitude (world units), phase,
// turns per PERIOD (negative: the crest moves along +k), push direction.
const WAVES = [
  [0.0042, 0.0030, 26, 0.4, -2, 0.6, -0.8],
  [0.0027, 0.0051, 22, 2.1, -2, 0.92, 0.39],
  [-0.0035, 0.0046, 15, 4.4, 1, 0.3, 0.95],
  [0.0068, 0.0021, 9, 1.2, -3, -0.7, 0.71],
  [0.0019, 0.0016, 34, 5.6, -1, -0.45, 0.89],
];
// Vortices: centre (world units), orbit radii, orbit turns, phase, reach, twist (radians).
const VORTICES = [
  [420, 300, 180, 120, 1, 0.3, 300, 0.55],
  [1150, 620, 220, 150, -1, 2.4, 340, -0.5],
  [800, 980, 260, 110, 1, 4.6, 280, 0.45],
  [1400, 160, 150, 200, -1, 1.1, 260, -0.4],
];

function displace(x, y, tau, out) {
  // A slow domain warp makes the waves meander instead of running straight.
  const wx = x + 70 * Math.sin(0.0016 * y + 0.7 + tau);
  const wy = y + 70 * Math.sin(0.0019 * x + 2.3 - tau);
  let dx = 0;
  let dy = 0;
  for (const [kx, ky, amplitude, phase, turns, px, py] of WAVES) {
    const s = amplitude * Math.sin(kx * wx + ky * wy + phase + turns * tau);
    dx += s * px;
    dy += s * py;
  }
  let qx = x + dx;
  let qy = y + dy;
  for (const [cx, cy, rx, ry, turns, phase, reach, twist] of VORTICES) {
    const ox = cx + rx * Math.cos(turns * tau + phase);
    const oy = cy + ry * Math.sin(turns * tau + phase);
    const vx = qx - ox;
    const vy = qy - oy;
    const distance = (vx * vx + vy * vy) / (reach * reach);
    if (distance > 6) continue; // too far for the twist to show
    const falloff = Math.exp(-distance);
    // The twist breathes in and out, so each vortex gathers and releases.
    const angle = twist * falloff * (0.65 + 0.35 * Math.sin(tau + phase));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    qx = ox + vx * cos - vy * sin;
    qy = oy + vx * sin + vy * cos;
  }
  out[0] = qx;
  out[1] = qy;
}

export function createMesh({ color = LINE, width: lineWidth = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'seo-pattern';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  const { gsap } = window;
  const moveY = gsap?.quickTo(canvas, 'y', { duration: 0.9, ease: 'power3.out' });
  const point = new Float32Array(2);
  let grid;
  let active = false;

  function size() {
    const box = canvas.getBoundingClientRect();
    const width = Math.round(box.width);
    const height = Math.round(box.height);
    if (!width || !height) return false;
    if (grid?.width === width && grid.height === height) return true;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const scale = Math.max(width, height * 1.25) / WORLD; // px per world unit
    const step = SPACING / DETAIL;
    // One cell of margin on every side, so a warped edge never shows a gap.
    const cols = Math.ceil(width / scale / step) + 2 * DETAIL;
    const rows = Math.ceil(height / scale / step) + 2 * DETAIL;
    grid = {
      width, height, ratio, scale, step, cols, rows,
      x: new Float32Array((cols + 1) * (rows + 1)),
      y: new Float32Array((cols + 1) * (rows + 1)),
    };
    return true;
  }

  function draw(seconds) {
    if (!size()) return;
    const { width, height, ratio, scale, step, cols, rows, x, y } = grid;
    const tau = (seconds % PERIOD) / PERIOD * TAU;
    const margin = DETAIL * step;
    for (let j = 0; j <= rows; j += 1) {
      const onRow = j % DETAIL === 0;
      for (let i = 0; i <= cols; i += 1) {
        if (!onRow && i % DETAIL) continue; // inside a cell: no line passes here
        displace(i * step - margin, j * step - margin, tau, point);
        const k = j * (cols + 1) + i;
        x[k] = point[0] * scale;
        y[k] = point[1] * scale;
      }
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.beginPath();
    for (let j = 0; j <= rows; j += DETAIL) {
      let k = j * (cols + 1);
      context.moveTo(x[k], y[k]);
      for (let i = 1; i <= cols; i += 1) { k += 1; context.lineTo(x[k], y[k]); }
    }
    for (let i = 0; i <= cols; i += DETAIL) {
      context.moveTo(x[i], y[i]);
      for (let j = 1; j <= rows; j += 1) { const k = j * (cols + 1) + i; context.lineTo(x[k], y[k]); }
    }
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.stroke();
  }

  const clock = () => (gsap ? gsap.ticker.time : performance.now() / 1000);
  const tick = () => draw(clock());

  return {
    element: canvas,
    // The mesh moves only while its green screen is showing.
    setActive(on) {
      if (on === active) return;
      active = on;
      if (!gsap) return void (on && tick());
      if (on) { tick(); gsap.ticker.add(tick); } else gsap.ticker.remove(tick);
    },
    // Parallax: the mesh rises more slowly than the content in front of it.
    setScroll(progress) {
      const shift = -progress * PARALLAX * document.documentElement.clientHeight;
      if (moveY) moveY(shift); else canvas.style.transform = `translateY(${shift}px)`;
    },
    resize() { grid = undefined; if (active) tick(); },
  };
}
