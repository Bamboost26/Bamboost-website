// Services page: the opening, "Inside the search engine" (services-hero.css).
//
// A magnifying glass (three.js) with a search page behind its lens. It turns
// into place, the query types itself, and as the page scrolls the glass comes
// to the middle and the camera goes in through it. The search page grows with
// the glass until it fits the screen; the rim and the handle go on past the
// edges, and the same page is left filling the screen.
//
// Then the glass comes back, and the same one goes over every service in turn,
// now on the right, now on the left: the search page with "Our Services", SEO
// and each part of it, then web development and Google Ads. Their pages lie
// muted on one long surface that moves up as the glass goes; the lens shows
// that very surface, larger and sharp. Everything is worked out from how far
// the page has scrolled, so it runs backwards the same way.
//
// Each page is drawn once, to one texture (js/services-boards.js has all but
// the first); the typing and the results' arrival are done in the shader. Frames are
// drawn only when something has changed. With reduced motion, no WebGL 2 or a
// modest machine, pictures of the same glass stand in and all of it is one
// plain page. ?quality=high or ?quality=low in the address settles which.
import * as THREE from 'three';
import { SPAN as BOARD, BOARDS } from './services-boards.js?v=3';

const root = document.documentElement;
const hero = document.querySelector('.sh');
const { gsap, ScrollTrigger } = window;

const QUERY = 'interior designers near me';
const SPAN = 3.2; // how much the search page's texture covers, in lens radii
const FOV = 28;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const part = (p, from, to) => clamp((p - from) / (to - from));
const inOut = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function flat() {
  root.classList.remove('sh-live');
  root.classList.add('sh-flat', 'sh-go');
  root.removeAttribute('data-sh-in');
  ScrollTrigger?.refresh();
}

if (hero && root.classList.contains('sh-live')) {
  const wanted = new URLSearchParams(location.search).get('quality');
  const modest = wanted ? wanted === 'low' : (navigator.hardwareConcurrency || 8) < 4 || (navigator.deviceMemory || 8) < 4;
  if (!gsap || !ScrollTrigger || modest) flat();
  else open(wanted === 'high').catch(error => { console.info('Services: no 3D here, so the glass is a picture.', error.message); flat(); });
}

// The search page ------------------------------------------------------------------
// Drawn in lens radii from the middle of the lens, y down.
function searchPage(compact, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  const u = size / SPAN;
  c.scale(u, u);
  c.translate(SPAN / 2, SPAN / 2);
  const INK = '#123b22', MUTED = '#52664c';
  const font = (px, weight = 400) => { c.font = `${weight} ${px}px "Google Sans", system-ui, sans-serif`; };
  const box = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const words = (text, x, y, px, weight, colour, align = 'left') => { font(px, weight); c.fillStyle = colour; c.textAlign = align; c.fillText(text, x, y); };
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillRect(-SPAN, -SPAN, 2 * SPAN, 2 * SPAN);

  const s = compact
    ? { logo: [-0.64, 0.21], bar: [-0.5, 0.24, 0.8], query: 0.088, tabs: 0, note: [-0.145, 0.074], card: [-0.05, 0.42, 0.84], name: 0.115, line: 0.076, rows: 0.47, step: 0.28 }
    : { logo: [-0.655, 0.2], bar: [-0.505, 0.19, 0.78], query: 0.07, tabs: -0.215, note: [-0.085, 0.045], card: [-0.02, 0.36, 0.88], name: 0.092, line: 0.055, rows: 0.44, step: 0.235 };

  words('Google', 0, s.logo[0], s.logo[1], 500, INK, 'center');

  // The bar, with the whole query in it; the shader uncovers it.
  const [by, bh, bw] = s.bar;
  c.save();
  c.shadowColor = 'rgb(18 59 34 / 16%)';
  c.shadowBlur = 0.05 * u;
  c.shadowOffsetY = 0.012 * u;
  c.fillStyle = '#fff';
  box(-bw, by, 2 * bw, bh, bh / 2);
  c.fill();
  c.restore();
  c.lineWidth = 0.005;
  c.strokeStyle = 'rgb(18 59 34 / 22%)';
  box(-bw, by, 2 * bw, bh, bh / 2);
  c.stroke();
  const mid = by + bh / 2;
  const qx = -bw + bh * 0.42;
  words(QUERY, qx, mid, s.query, 400, INK);
  const stops = [...QUERY].map((_, i) => qx + c.measureText(QUERY.slice(0, i + 1)).width);
  c.fillStyle = INK;
  c.beginPath();
  c.arc(bw - bh / 2, mid, bh * 0.37, 0, 7);
  c.fill();
  c.strokeStyle = '#f7f7f2';
  c.lineWidth = bh * 0.06;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(bw - bh * 0.53, mid - bh * 0.03, bh * 0.12, 0, 7);
  c.moveTo(bw - bh * 0.44, mid + bh * 0.06);
  c.lineTo(bw - bh * 0.36, mid + bh * 0.14);
  c.stroke();

  if (s.tabs) {
    ['All', 'Maps', 'Images', 'News'].forEach((tab, i) => words(tab, -0.66 + i * 0.3, s.tabs, 0.052, i ? 400 : 600, i ? MUTED : INK));
    c.fillStyle = INK;
    c.fillRect(-0.66, s.tabs + 0.045, 0.06, 0.008);
  }
  words(compact ? 'Illustrative example' : 'Illustrative example, not a guaranteed ranking', compact ? 0 : -0.66, s.note[0], s.note[1], 400, MUTED, compact ? 'center' : 'left');

  // The result that stands out.
  const [cy, ch, cw] = s.card;
  c.fillStyle = '#e6f1de';
  box(-cw, cy, 2 * cw, ch, 0.075);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 0.009;
  c.stroke();
  const ix = -cw + 0.17, iy = cy + ch / 2;
  c.fillStyle = INK;
  c.beginPath();
  c.arc(ix, iy, 0.095, 0, 7);
  c.fill();
  c.fillStyle = '#c8f65b'; // a small shopfront
  box(ix - 0.045, iy - 0.042, 0.09, 0.034, 0.008);
  c.fill();
  c.fillStyle = '#f7f7f2';
  c.fillRect(ix - 0.037, iy + 0.001, 0.074, 0.044);
  c.fillStyle = INK;
  c.fillRect(ix - 0.01, iy + 0.014, 0.02, 0.031);
  words('Your business', ix + 0.17, cy + ch * 0.35, s.name, 600, INK);
  words(compact ? 'Found first by customers' : 'The one customers see, call and visit', ix + 0.17, cy + ch * 0.68, s.line, 400, MUTED);

  // The rest of the page, for the way in.
  for (let i = 0; i < 4; i++) {
    const y = s.rows + i * s.step;
    c.fillStyle = '#e9ece5';
    c.beginPath();
    c.arc(-0.66, y + 0.075, 0.05, 0, 7);
    c.fill();
    words(`Business ${'BCDE'[i]}`, -0.56, y + 0.045, s.name * 0.68, 500, MUTED);
    c.fillStyle = '#e9ece5';
    box(-0.56, y + 0.095, [0.92, 0.78, 0.86, 0.7][i], 0.026, 0.013);
    c.fill();
  }
  return { canvas, stops: [qx, ...stops], bar: [by, by + bh], right: bw - bh, rows: by + bh + 0.03, top: s.logo[0] - 0.15, bottom: s.rows + 3 * s.step + 0.2 };
}

// The glass -------------------------------------------------------------------------
// A studio for the metal and lacquer to reflect: light walls, two long lamps,
// and something dark opposite.
function studio(renderer) {
  const scene = new THREE.Scene();
  const add = (w, h, d, x, y, z, colour, power = 1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    scene.add(m);
  };
  add(20, 20, 20, 0, 0, 0, '#b9bdb3', 0.8);
  add(9, 0.2, 5, -2, 9, 3, '#ffffff', 9);
  add(0.2, 12, 2.2, -9, 1, 5, '#ffffff', 8);
  add(0.2, 9, 1, 9, 2, 3, '#f7f7f2', 5);
  add(6, 1.6, 0.2, -1, 4.5, 9.5, '#ffffff', 5);
  add(14, 0.2, 14, 0, -9, 0, '#16321f', 0.5);
  add(5, 9, 0.2, 5, -2, 9, '#12281a', 0.4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(scene, 0.02).texture;
  pmrem.dispose();
  scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return map;
}

const turned = (points, segments) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
// A closed ring with rounded edges: r inner to outer, depth either side.
function ring(inner, outer, depth, round, segments) {
  const pts = [];
  const corner = (r, y, from) => { for (let i = 0; i <= 8; i++) { const a = from + (i / 8) * Math.PI / 2; pts.push([r + Math.cos(a) * round, y + Math.sin(a) * round]); } };
  corner(outer - round, -depth + round, -Math.PI / 2);
  corner(outer - round, depth - round, 0);
  corner(inner + round, depth - round, Math.PI / 2);
  corner(inner + round, -depth + round, Math.PI);
  pts.push(pts[0]);
  return turned(pts, segments).rotateX(Math.PI / 2);
}
// The same, but swelling to a soft crest, so that it catches the lamps.
function band(inner, outer, depth, segments) {
  const mid = (inner + outer) / 2, half = (outer - inner) / 2, pts = [];
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
    pts.push([mid + Math.sign(x) * Math.abs(x) ** 0.8 * half, Math.sign(y) * Math.abs(y) ** 0.8 * depth]);
  }
  return turned(pts, segments).rotateX(Math.PI / 2);
}

function shadowTexture() {
  const n = 512, unit = n / 5;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const c = canvas.getContext('2d');
  // Drawn off the side, so that only its soft shadow lands on the canvas.
  c.shadowColor = '#123b22';
  c.shadowBlur = 34;
  c.shadowOffsetX = n * 2;
  c.translate(-n * 2 + 1.75 * unit, 1.65 * unit);
  c.lineCap = 'round';
  c.lineWidth = 0.14 * unit;
  c.beginPath();
  c.arc(0, 0, 1.06 * unit, 0, 7);
  c.stroke();
  c.lineWidth = 0.27 * unit;
  c.beginPath();
  c.moveTo(0.72 * unit, 0.86 * unit);
  c.lineTo(2.15 * unit, 2.56 * unit);
  c.stroke();
  return new THREE.CanvasTexture(canvas);
}

// The surface: the search page and the two pages nearest the glass, one with an
// odd place in the order (odd) and one with an even (even), each read at a
// point in its own units. White is nothing there, so they are multiplied.
const SURFACE = `
precision highp float;
uniform sampler2D page, odd, even;
uniform float typed, caret, rowsAt, rows, right;
uniform vec2 bar;
vec3 from(sampler2D map, vec2 q, float span, float lod) {
  vec2 uv = vec2(q.x, -q.y) / span + 0.5;
  return any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0))) ? vec3(1.0) : textureLod(map, uv, lod).rgb;
}
vec3 search(vec2 q, float lod) {
  // The results come up from just below, the higher ones first.
  float t = 1.0;
  if (q.y > rowsAt) { t = smoothstep(0.0, 1.0, clamp(rows * 3.2 - (q.y - rowsAt) * 1.1, 0.0, 1.0)); q.y -= (1.0 - t) * 0.07; }
  vec3 c = mix(vec3(1.0), from(page, q, ${SPAN.toFixed(1)}, lod), t);
  // What has not been typed yet is not there.
  float inBar = step(bar.x + 0.03, q.y) * step(q.y, bar.y - 0.03);
  c = mix(c, vec3(1.0), inBar * step(typed + 0.004, q.x) * step(q.x, right));
  float line = inBar * step(abs(q.x - typed - 0.014), 0.0035) * step(abs(q.y - (bar.x + bar.y) * 0.5), 0.05);
  return mix(c, vec3(0.071, 0.231, 0.133), line * caret);
}`;
const LENS_VERTEX = `
varying vec2 vAt;
void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LENS_FRAGMENT = `${SURFACE}
varying vec2 vAt;
uniform vec2 centre, look[3];
uniform float ui[2], glass, turn;
uniform vec3 lod;
vec3 read(vec2 d, float k) {
  return search(d / ui[0] * k + look[0], lod.x) * from(odd, d / ui[1] * k + look[1], ${BOARD.toFixed(1)}, lod.y) * from(even, d / ui[1] * k + look[2], ${BOARD.toFixed(1)}, lod.z);
}
void main() {
  float r = length(vAt);
  vec2 d = gl_FragCoord.xy - centre;
  d.y = -d.y;
  // A thick lens: straight in the middle, drawn in towards its edge.
  float bend = pow(clamp(r, 0.0, 1.0), 9.0) * glass;
  vec3 c = vec3(read(d, 1.0 + bend * 0.31).r, read(d, 1.0 + bend * 0.32).g, read(d, 1.0 + bend * 0.33).b);
  // The light stays where it is however the glass is turned.
  vec2 p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vAt;
  // The rim's shade on the glass, the green of its edge, and the window.
  float shade = smoothstep(0.86, 1.07, length(p + vec2(0.04, -0.05)));
  c = mix(c, vec3(0.30, 0.40, 0.32), shade * 0.42 * glass);
  c = mix(c, vec3(0.60, 0.73, 0.58), pow(clamp(r, 0.0, 1.0), 22.0) * 0.5 * glass);
  float crescent = smoothstep(0.965, 0.95, r) * smoothstep(0.955, 0.975, length(p - vec2(0.03, -0.04)));
  float upper = smoothstep(0.1, 0.8, dot(normalize(p + 1e-4), normalize(vec2(-0.6, 0.8))));
  c = mix(c, vec3(1.0), crescent * upper * 0.75 * glass);
  float low = smoothstep(0.95, 0.93, r) * smoothstep(0.88, 0.93, length(p + vec2(0.02, -0.03))) * smoothstep(0.5, 0.95, dot(normalize(p + 1e-4), normalize(vec2(0.65, -0.75))));
  c = mix(c, vec3(0.93, 1.0, 0.88), low * 0.55 * glass);
  gl_FragColor = vec4(c, 1.0);
}`;
// What lies around the glass: the same surface, smaller, pale and a little soft.
const UNDER_FRAGMENT = `${SURFACE}
uniform vec2 board[3];
uniform float base, end;
uniform vec3 far;
void main() {
  vec2 s = gl_FragCoord.xy;
  vec2 a = (s - board[0]) / base, b = (s - board[1]) / base, d = (s - board[2]) / base;
  a.y = -a.y; b.y = -b.y; d.y = -d.y;
  vec3 c = mix(vec3(1.0), search(a, far.x), smoothstep(end, end - 0.15, a.y)) * from(odd, b, ${BOARD.toFixed(1)}, far.y) * from(even, d, ${BOARD.toFixed(1)}, far.z);
  gl_FragColor = vec4(vec3(0.969, 0.969, 0.949) * mix(vec3(1.0), c, 0.34), 1.0);
}`;
function makeGlass(renderer, page) {
  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(-3, 5, 6);
  scene.add(key);

  const steel = new THREE.MeshStandardMaterial({ color: '#e3e4dd', metalness: 1, roughness: 0.17 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1b3a26', metalness: 0.5, roughness: 0.42 });
  const lacquer = new THREE.MeshPhysicalMaterial({ color: '#123b22', metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.09 });

  const body = new THREE.Group();
  body.add(new THREE.Mesh(band(0.998, 1.13, 0.105, 192), steel));
  body.add(new THREE.Mesh(ring(0.975, 1.012, 0.075, 0.012, 160), dark));
  body.add(new THREE.Mesh(ring(1.1, 1.142, 0.022, 0.01, 160), dark));

  // The handle, turned about its own length, then set to lower right.
  const arm = new THREE.Group();
  const along = (pts, material) => arm.add(new THREE.Mesh(turned(pts.map(([r, y]) => [r, -y]).reverse(), 48), material));
  along([[0, 1.09], [0.1, 1.09], [0.1, 1.15], [0.078, 1.175], [0.072, 1.28], [0.078, 1.36], [0.112, 1.385], [0.122, 1.4], [0.122, 1.44], [0.112, 1.455], [0.112, 1.47], [0.122, 1.485], [0.122, 1.53], [0.112, 1.55], [0, 1.55]], steel);
  const grip = [[0, 1.545], [0.112, 1.545]];
  for (let i = 0; i <= 28; i++) { const t = i / 28; grip.push([0.118 + 0.052 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.04)) ** 0.8, 1.56 + t * 1.72]); }
  grip.push([0, 3.28]);
  along(grip, lacquer);
  const cap = [[0, 3.27], [0.134, 3.27], [0.142, 3.285], [0.142, 3.35]];
  for (let i = 1; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; cap.push([0.142 * Math.cos(a), 3.35 + 0.09 * Math.sin(a)]); }
  along(cap, steel);
  arm.rotation.z = 0.7;
  body.add(arm);

  const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  blank.needsUpdate = true;
  const two = () => new THREE.Vector2();
  const uniforms = {
    page: { value: new THREE.CanvasTexture(page.canvas) }, odd: { value: blank }, even: { value: blank },
    typed: { value: page.stops[0] }, caret: { value: 1 }, rowsAt: { value: page.rows }, rows: { value: 0 }, right: { value: page.right }, bar: { value: new THREE.Vector2(...page.bar) },
    centre: { value: two() }, look: { value: [two(), two(), two()] }, ui: { value: [1, 1] }, lod: { value: new THREE.Vector3() }, glass: { value: 1 }, turn: { value: 0 },
    board: { value: [two(), two(), two()] }, base: { value: 1 }, end: { value: 9 }, far: { value: new THREE.Vector3() },
  };
  body.add(new THREE.Mesh(new THREE.CircleGeometry(1.005, 128), new THREE.ShaderMaterial({ vertexShader: LENS_VERTEX, fragmentShader: LENS_FRAGMENT, uniforms, transparent: true })));
  const under = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: UNDER_FRAGMENT, uniforms, depthTest: false, depthWrite: false }));
  under.frustumCulled = false;
  under.renderOrder = -2;
  under.visible = false;
  scene.add(under);
  scene.add(body);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false }));
  shadow.position.set(0.75, -0.85, 0);
  shadow.renderOrder = -1;
  // It turns with the glass but always falls the same way.
  const cast = new THREE.Group();
  cast.position.set(0.13, -0.2, -0.4);
  cast.add(shadow);
  scene.add(cast);
  return { scene, body, shadow, cast, under, uniforms, blank };
}

// Where the glass looks on each page, at first and at last, in its own units.
const LOOKS = [[[-0.16, -0.14], [-0.38, 0.16]], ...BOARDS.map(o => o.look)];
const LAST = LOOKS.length - 1;
// The opening ------------------------------------------------------------------------
async function open(forced) {
  const pin = hero.querySelector('.sh-pin');
  const stage = hero.querySelector('.sh-stage');
  const lens = hero.querySelector('.sh-lens');
  const text = hero.querySelector('.sh-text');
  const header = document.getElementById('top-bar');
  const panels = [...hero.querySelectorAll('.sh-panel')];
  const narrow = matchMedia('(max-width: 56rem)');
  const compact = narrow.matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'sh-canvas';
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !forced });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  // The search page is lettered in the site's own font, so wait for it a moment.
  await Promise.race([Promise.all([400, 500, 600].map(w => document.fonts.load(`${w} 40px "Google Sans"`, QUERY))), new Promise(r => setTimeout(r, 1500))]);
  // Sharp enough to be read filling the screen.
  const fits = small => Math.min(pin.clientWidth * (small ? 0.57 : 0.44), pin.clientHeight * 0.72);
  const pixels = small => clamp(Math.ceil(SPAN * fits(small) * Math.min(window.devicePixelRatio || 1, 1.75) / 256) * 256, 1280, Math.min(3072, renderer.capabilities.maxTextureSize));
  const page = searchPage(compact, pixels(compact));
  const { scene, body, shadow, cast, under, uniforms, blank } = makeGlass(renderer, page);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  stage.append(canvas);
  // The services' words ride along in the stage.
  const chapters = hero.querySelector('.sh-chapters');
  const words = [...chapters.children];
  pin.append(chapters);
  // The other pages are drawn one at a time once the opening has settled, or
  // when they are about to be needed.
  blank.userData.grain = 1;
  const sheets = [blank];
  const dress = i => {
    if (i < 1 || i > LAST || sheets[i]) return;
    const size = clamp(Math.ceil(BOARD * 1.5 * run.b * dpr / 256) * 256, 1024, 1792);
    const drawn = BOARDS[i - 1].draw(size);
    const texture = new THREE.CanvasTexture(drawn);
    renderer.initTexture(texture);
    texture.userData.grain = size / BOARD;
    drawn.width = drawn.height = 1; // the graphics card has it now
    sheets[i] = texture;
  };
  // Where the lens rests is the stylesheet's business: .sh-lens is its circle.
  // The scroll, in pixels: in through the lens, a pause, the glass coming back,
  // then a stay at each service and the way to the next.
  let W, H, dpr, rest, run;
  function measure() {
    W = pin.clientWidth;
    H = pin.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    let x = 0, y = 0;
    for (let n = lens; n && n !== pin; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    const r = lens.offsetWidth / 2;
    rest = { x: x + r, y: y + r, r };
    const ui = Math.max(r * 1.15, fits(narrow.matches));
    const clear = header.offsetHeight + 12;
    const atTop = page.top + (H / 2 - clear) / ui; // its top just below the header
    const middle = (page.top + page.bottom) / 2 + clear / 2 / ui * -1;
    const small = narrow.matches;
    // On small screens the glass has the room between the header and the words.
    const floor = small ? Math.min(...words.map(el => parseFloat(getComputedStyle(el).paddingTop))) : H;
    const bar = header.offsetHeight + (small ? 12 : 22);
    const reach = small ? Math.min(W * 0.35, (floor - bar) / 2.36) : Math.min(H * 0.3, W * 0.19);
    const b = small ? Math.min(W * 0.47, reach * 1.32) : Math.min(W * 0.255, H * 0.42);
    const high = small ? (bar + floor) / 2 : H * 0.54;
    run = {
      ui, look: Math.min(atTop, middle), small, b, r: reach, bar, floor,
      zoom: H * 0.8, hold: H * 0.1, back: H * 0.5, stay: H * 0.26, go: H * 0.32, last: H * 0.3,
      boards: LOOKS.map((_, i) => ({ x: W * (small ? 0.5 : i % 2 ? 0.27 : 0.73), y: i || small ? high : high - 0.28 * b })),
    };
    run.all = Math.round(run.zoom + run.hold + run.back + LAST * (run.stay + run.go) + run.last);
    hero.style.height = `${H + run.all}px`;
    uniforms.base.value = b * dpr;
    uniforms.end.value = small ? 0.98 : 9;
  }
  const at = { p: 0, arrive: 0, show: 0, px: 0, py: 0, rows: 0 };
  const hide = (el, seen, x, y, scale = 1) => {
    el.style.opacity = seen;
    el.style.visibility = seen < 0.01 ? 'hidden' : '';
    el.style.transform = seen === 1 ? '' : `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${scale.toFixed(3)})`;
  };
  function draw() {
    const along = at.p * run.all;
    const p = clamp(along / run.zoom);
    const corner = Math.hypot(W, H) / 2;
    const move = inOut(part(p, 0, 0.6));
    const zoom = inOut(part(p, 0.02, 1));
    const off = 1 - at.arrive;
    if (p > 0.5) dress(1);

    // In: from its place to the middle, growing until the rim and the handle
    // are past the corners of the screen. The search page grows at the glass's
    // own rate, and eases to a stop at the size that fits the screen.
    let cx = lerp(rest.x, W / 2, move) + off * rest.r * 0.5;
    let cy = lerp(rest.y, H / 2, move) + off * rest.r * 0.4;
    const grows = Math.log(corner * 1.12 / rest.r);
    let r = rest.r * Math.exp(grows * zoom) * lerp(1, 0.8, off);
    const fit = Math.log(run.ui / rest.r);
    const pull = Math.min(grows, 3 * fit);
    let ui = rest.r * Math.exp(pull * zoom * (1 - zoom) ** 2 + fit * zoom * zoom * (3 - 2 * zoom)) * lerp(1, 0.8, off);
    let lookX = 0, lookY = run.look * inOut(part(p, 0.1, 1));

    // Over the services: cam is how far along the surface we are, in services;
    // each has its own stretch of the scroll to be looked over.
    const gone = along - run.zoom - run.hold;
    const back = inOut(clamp(gone / run.back));
    const s = gone - run.back;
    const stride = run.stay + run.go;
    const n = clamp(Math.floor(s / stride), 0, LAST - 1);
    const e = inOut(part(s, n * stride + run.stay, (n + 1) * stride));
    const cam = n + e;
    if (back > 0) [n, n + 1, n + 2].forEach(dress);
    const { b } = run;
    const spot = i => {
      const u = part(s, i * stride - run.go * 0.4, i * stride + run.stay + (i < LAST ? run.go * 0.25 : run.last - run.stay));
      const t = inOut(u);
      const [from, to] = LOOKS[i];
      return {
        x: clamp(run.boards[i].x + lerp(from[0], to[0], t) * b, run.r * 1.16, W - run.r * 1.16),
        y: Math.min(Math.max(run.boards[i].y + lerp(from[1], to[1], t) * b, run.bar + run.r * 1.16), run.floor - run.r * 1.16),
        more: lerp(1.22, 1.5, inOut(Math.min(1, u * 1.5))),
        soft: i ? 1.3 * (1 - part(u, 0.1, 0.55)) : 0,
      };
    };
    const one = spot(n), two = spot(n + 1);
    const more = lerp(one.more, two.more, e);
    const soft = lerp(one.soft, two.soft, e);
    if (back > 0) {
      cx = lerp(cx, lerp(one.x, two.x, e), back);
      cy = lerp(cy, lerp(one.y, two.y, e), back);
      r = Math.exp(lerp(Math.log(r), Math.log(run.r * (1 - 0.1 * Math.sin(Math.PI * e))), back));
      ui = Math.exp(lerp(Math.log(ui), Math.log(more * b), back));
    }
    // The pages draw together as the glass crosses, so that it is never over nothing.
    const apart = d => Math.sign(d) * Math.min(1, Math.abs(d)) ** 1.75 * 0.86 + Math.sign(d) * Math.max(0, Math.abs(d) - 1) * 1.5;
    const boards = run.boards.map((o, i) => ({ x: o.x, y: o.y + apart(i - cam) * H }));
    if (back > 0) {
      lookX = lerp(lookX, (cx - boards[0].x) / b, back);
      lookY = lerp(lookY, (cy - boards[0].y) / b, back);
    }
    const left = n % 2 ? 1 - e : e; // 0 with the glass on the right, 1 on the left
    const calm = Math.max(1 - zoom, back);
    const leave = part(s, LAST * stride, LAST * stride + run.last); // the handle swings clear of the edge below
    const turn = (lerp(run.small ? 0.75 : 0, run.small ? -2.15 : -1.4, left) + (run.small ? 0 : 0.4 * inOut(leave))) * back;
    camera.position.set((W / 2 - cx) / r, (cy - H / 2) / r, H / 2 / (r * tan));
    body.rotation.set((0.07 + at.py * 0.05) * calm, (lerp(-0.2, 0.2, left * back) + at.px * 0.08 - off * 0.55) * calm, off * -0.5 + Math.sin(zoom * Math.PI) * 0.06 + turn);
    cast.rotation.z = turn;
    shadow.material.opacity = 0.34 * at.arrive * Math.max(1 - part(zoom, 0, 0.6), part(back, 0.4, 1) * (1 - 0.6 * leave));

    uniforms.centre.value.set(cx * dpr, (H - cy) * dpr);
    uniforms.turn.value = body.rotation.z;
    uniforms.ui.value = [ui * dpr, more * b * dpr];
    const lean = at.px * 0.02 * calm, nod = at.py * 0.016 * calm;
    uniforms.look.value[0].set(lookX + lean, lookY + nod);
    const near = n % 2 ? [0, n, n + 1] : [0, n + 1, n];
    const grain = [uniforms.page.value.image.width / SPAN, ...near.slice(1).map(i => (sheets[i] || blank).userData.grain)];
    uniforms.odd.value = sheets[near[1]] || blank;
    uniforms.even.value = sheets[near[2]] || blank;
    [1, 2].forEach(k => uniforms.look.value[k].set((cx - boards[near[k]].x) / b + lean, (cy - boards[near[k]].y) / b + nod));
    const lod = (g, scale) => Math.log2(g / (scale * dpr)) - 0.25;
    uniforms.lod.value.set(lod(grain[0], ui), lod(grain[1], more * b) + soft, lod(grain[2], more * b) + soft);
    uniforms.far.value.set(...grain.map(g => lod(g, b) + 1.1));
    near.forEach((i, k) => uniforms.board.value[k].set(boards[i].x * dpr, (H - boards[i].y) * dpr));
    under.visible = back > 0;
    uniforms.glass.value = Math.max(1 - part(zoom, 0.45, 1), part(back, 0.15, 0.7));
    uniforms.rows.value = p > 0.02 ? Math.max(at.rows, part(p, 0.02, 0.2)) : at.rows;
    canvas.style.opacity = at.show;
    // Behind the header the stage itself shows: the search page's white, then
    // off-white again as the glass comes back.
    const white = part(p, 0.6, 0.95) * (1 - part(back, 0, 0.3));
    pin.style.backgroundColor = white ? `rgb(${[247, 247, 242].map(v => lerp(v, 255, white).toFixed(1)).join(' ')})` : '';
    renderer.render(scene, camera);

    // Their words come and go with the surface.
    words.forEach((el, i) => {
      const seen = clamp(1.15 - Math.abs(i - cam) * 4.5) * (i ? 1 : part(back, 0.72, 1));
      el.style.opacity = seen.toFixed(3);
      el.style.pointerEvents = seen > 0.6 ? 'auto' : 'none';
      el.style.transform = `translate3d(0,${((i - cam) * H * 0.8 + (i ? 0 : (1 - back) * 90)).toFixed(1)}px,0)`;
    });

    const away = part(p, 0.01, 0.16);
    hide(text, 1 - away, -away * 60, 0);
    panels.forEach((el, i) => {
      const t = inOut(part(p, 0.04 + i * 0.025, 0.24 + i * 0.025));
      hide(el, 1 - t, (i === 1 ? 1 : -1) * t * 70, (i === 2 ? 1 : -1) * t * 46, 1 + t * 0.12);
    });
  }

  // Only when something has changed.
  let dirty = true;
  let seen = true;
  const touch = () => { dirty = true; };
  gsap.ticker.add(() => { if (dirty && seen && !document.hidden) { dirty = false; draw(); } });
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; }).observe(hero);
  document.addEventListener('visibilitychange', touch);

  measure();
  ScrollTrigger.addEventListener('refreshInit', measure);
  const trigger = ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: self => { at.p = self.progress; root.toggleAttribute('data-sh-in', self.progress < 0.998); touch(); },
    onRefresh: self => { at.p = self.progress; root.toggleAttribute('data-sh-in', self.progress < 0.998); touch(); },
  });
  ScrollTrigger.refresh();

  // Arrival: the glass turns into place, the query is typed, the results come.
  const typeTo = n => { uniforms.typed.value = page.stops[n]; touch(); };
  const count = { n: 0 };
  root.classList.add('sh-go');
  if (trigger.progress > 0.02) {
    Object.assign(at, { arrive: 1, show: 1, rows: 1 });
    typeTo(QUERY.length);
    uniforms.caret.value = 0;
  } else {
    gsap.timeline({ onUpdate: touch })
      .to(at, { show: 1, duration: 0.5, ease: 'none' }, 0)
      .to(at, { arrive: 1, duration: 1.7, ease: 'power3.out' }, 0)
      .to(count, { n: QUERY.length, duration: 1.5, ease: 'none', onUpdate: () => typeTo(Math.floor(count.n)) }, 1.05)
      .to(at, { rows: 1, duration: 0.9, ease: 'power2.out' }, 2.75)
      .set(uniforms.caret, { value: 0 }, 2.75);
  }
  const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
  const prepare = i => idle(() => {
    if (!canvas.isConnected) return;
    dress(i);
    if (i < LAST) { prepare(i + 1); return; }
    // Drawn once out of sight, so that nothing is prepared mid-scroll.
    if (under.visible) return;
    const aside = new THREE.WebGLRenderTarget(4, 4);
    under.visible = true;
    renderer.setRenderTarget(aside);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    aside.dispose();
    under.visible = false;
    touch();
  });
  setTimeout(() => prepare(1), 4200);

  // It turns a little towards the mouse.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const x = gsap.quickTo(at, 'px', { duration: 0.9, ease: 'power3.out', onUpdate: touch });
    const y = gsap.quickTo(at, 'py', { duration: 0.9, ease: 'power3.out', onUpdate: touch });
    addEventListener('pointermove', event => { if (seen) { x((event.clientX / innerWidth) * 2 - 1); y((event.clientY / innerHeight) * 2 - 1); } }, { passive: true });
  }

  // A keyboard reader who reaches a service's link is taken to that service.
  chapters.addEventListener('focusin', event => {
    const i = words.findIndex(el => el.contains(event.target));
    pin.scrollTop = 0;
    if (i < 0 || words[i].style.opacity > 0.9) return;
    const y = trigger.start + run.zoom + run.hold + run.back + i * (run.stay + run.go) + (i < LAST ? run.stay : run.last) * 0.6;
    if (window.lenis) window.lenis.scrollTo(y, { immediate: true, force: true });
    else scrollTo(0, y);
  });

  new ResizeObserver(() => { measure(); draw(); }).observe(pin);
  const stop = () => {
    trigger.kill();
    canvas.remove();
    ScrollTrigger.removeEventListener('refreshInit', measure);
    pin.removeAttribute('style');
    hero.style.height = '';
    [text, ...panels, ...words].forEach(el => el.removeAttribute('style'));
    pin.after(chapters);
    sheets.forEach(sheet => sheet?.dispose());
    flat();
  };
  canvas.addEventListener('webglcontextlost', stop, { once: true });
  // Reduced motion turned on, the phone on its side, or across the two layouts.
  matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 30rem)').addEventListener('change', event => { if (!event.matches && canvas.isConnected) stop(); });
  narrow.addEventListener('change', () => { if (canvas.isConnected) { const next = searchPage(narrow.matches, pixels(narrow.matches)); Object.assign(page, next); uniforms.page.value.dispose(); uniforms.page.value = new THREE.CanvasTexture(next.canvas); uniforms.bar.value.set(...next.bar); uniforms.rowsAt.value = next.rows; uniforms.right.value = next.right; typeTo(QUERY.length); ScrollTrigger.refresh(); } });
}
