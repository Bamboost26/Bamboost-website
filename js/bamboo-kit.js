/* ==========================================================
   Bamboost — shared bamboo kit
   Procedural textures, materials and geometry used by both the hero
   bamboo (bamboo.js) and the root-and-shoot growth scene (growth.js).
   Materials are created once and shared by both renderers.
   ========================================================== */
import * as THREE from 'three';

/* ---------------- Procedural textures ----------------
   Every surface gets three maps drawn on canvases:
   colour (map), relief (normalMap, derived from a height canvas)
   and gloss (roughnessMap). Textures use their own RNG so the
   composition above stays deterministic. */
let tseed = 7031;
const trand = () => ((tseed = (tseed * 48271) % 2147483647) - 1) / 2147483646;
const trange = (a, b) => a + (b - a) * trand();
const MAX_ANISO = 8; // capped; plenty for the viewing angles used

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

/** Draws fn at x, x-w and x+w so blotches wrap seamlessly around the culm. */
function wrapDraw(w, x, fn) { fn(x); if (x < w * 0.25) fn(x + w); if (x > w * 0.75) fn(x - w); }

/** Height canvas (grey) → tangent-space normal map. */
function normalFromHeight(hc, strength = 2.5, wrapX = true) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [nc, ng] = makeCanvas(w, h);
  const out = ng.createImageData(w, h);
  const H = (x, y) => {
    x = wrapX ? (x + w) % w : Math.min(w - 1, Math.max(0, x));
    y = Math.min(h - 1, Math.max(0, y));
    return src[(y * w + x) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  ng.putImageData(out, 0, 0);
  return nc;
}

function toTexture(c, srgb, wrap = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = MAX_ANISO;
  return t;
}

/** Nudges a colour toward the Bamboost logo green (#006837) — a subtle brand tint. */
const LOGO_GREEN = new THREE.Color('#006837');
const LOGO_TINT = 0.18;
const brandTint = (hex, amt = LOGO_TINT) => '#' + new THREE.Color(hex).lerp(LOGO_GREEN, amt).getHexString();

const CULM_PALETTES = {
  fresh:  { dark: '#1f300a', base: '#3a5712', light: '#5c7c20', hi: '#748f30' },
  mature: { dark: '#26320b', base: '#455a18', light: '#677c2a', hi: '#7f8b3c' },
  aged:   { dark: '#2e3012', base: '#50561d', light: '#757236', hi: '#8f8449' },
};

/**
 * One internode skin. Canvas top = just below the upper node (uv.y = 1).
 * age 0..1 adds yellowing, speckles and grey lichen patches.
 */
function culmSkin(paletteName, age = 0) {
  const P = Object.fromEntries(Object.entries(CULM_PALETTES[paletteName]).map(([k, v]) => [k, brandTint(v)]));
  const w = 512, h = 1024;
  const [cc, g] = makeCanvas(w, h);   // colour
  const [hc, hg] = makeCanvas(w, h);  // height
  const [rc, rg] = makeCanvas(w, h);  // roughness

  // --- colour base: darker near both nodes, lighter mid-internode
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, P.dark);
  grad.addColorStop(0.05, P.base);
  grad.addColorStop(0.45, P.light);
  grad.addColorStop(0.7, P.light);
  grad.addColorStop(0.95, P.base);
  grad.addColorStop(1, P.dark);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // --- height base mid-grey; roughness base fairly glossy (culms are waxy-smooth)
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h);
  rg.fillStyle = 'rgb(0,165,0)'; rg.fillRect(0, 0, w, h);

  // --- soft tonal blotches (wrap around the culm)
  for (let i = 0; i < 70; i++) {
    const x = trand() * w, y = trand() * h;
    const rx = trange(30, 110), ry = trange(80, 320);
    const warm = trand() < 0.45 + age * 0.3;
    const col = warm ? `rgba(190,180,80,${trange(0.05, 0.12 + age * 0.1)})` : `rgba(25,55,10,${trange(0.05, 0.13)})`;
    wrapDraw(w, x, (xx) => {
      const rg2 = g.createRadialGradient(xx, y, 0, xx, y, rx);
      rg2.addColorStop(0, col); rg2.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(xx, y); g.scale(1, ry / rx); g.translate(-xx, -y);
      g.fillStyle = rg2; g.beginPath(); g.arc(xx, y, rx, 0, Math.PI * 2); g.fill(); g.restore();
    });
  }

  // --- long vertical fibres: colour streaks + matching grooves in the height map
  for (let i = 0; i < 900; i++) {
    const x = trand() * w;
    const y0 = trand() < 0.6 ? 0 : trand() * h;
    const y1 = Math.min(h, y0 + trange(h * 0.2, h));
    const lw = trange(0.4, 1.8);
    const dark = trand() > 0.45;
    g.strokeStyle = dark ? `rgba(20,40,5,${trange(0.04, 0.14)})` : `rgba(190,200,130,${trange(0.03, 0.08)})`;
    g.lineWidth = lw;
    const wob = trange(-2, 2);
    g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + wob, (y0 + y1) / 2, x + wob * 0.5, y1); g.stroke();
    hg.strokeStyle = dark ? `rgba(0,0,0,${trange(0.08, 0.22)})` : `rgba(255,255,255,${trange(0.05, 0.15)})`;
    hg.lineWidth = lw;
    hg.beginPath(); hg.moveTo(x, y0); hg.quadraticCurveTo(x + wob, (y0 + y1) / 2, x + wob * 0.5, y1); hg.stroke();
  }

  // --- waxy white bloom ring just below the node (powdery, rough, slightly raised)
  const bloomH = trange(110, 170);
  const bloom = g.createLinearGradient(0, 10, 0, 10 + bloomH);
  bloom.addColorStop(0, 'rgba(205,208,180,0.42)');
  bloom.addColorStop(0.5, 'rgba(200,204,175,0.18)');
  bloom.addColorStop(1, 'rgba(225,228,200,0)');
  g.fillStyle = bloom; g.fillRect(0, 10, w, bloomH);
  for (let i = 0; i < 2600; i++) {
    const y = 10 + Math.pow(trand(), 1.8) * bloomH;
    const x = trand() * w;
    g.fillStyle = `rgba(215,215,195,${trange(0.04, 0.18)})`;
    g.fillRect(x, y, trange(0.6, 2.2), trange(0.6, 2.2));
    rg.fillStyle = `rgba(0,${Math.round(trange(190, 240))},0,0.5)`;
    rg.fillRect(x, y, 3, 3);
  }
  const rBloom = rg.createLinearGradient(0, 10, 0, 10 + bloomH);
  rBloom.addColorStop(0, 'rgba(0,220,0,0.9)'); rBloom.addColorStop(1, 'rgba(0,220,0,0)');
  rg.fillStyle = rBloom; rg.fillRect(0, 10, w, bloomH);

  // --- node scar at the top edge and the subtle ring at the base
  const scar = g.createLinearGradient(0, 0, 0, 14);
  scar.addColorStop(0, 'rgba(48,40,14,0.95)'); scar.addColorStop(1, 'rgba(48,40,14,0)');
  g.fillStyle = scar; g.fillRect(0, 0, w, 14);
  const foot = g.createLinearGradient(0, h - 40, 0, h);
  foot.addColorStop(0, 'rgba(30,45,8,0)'); foot.addColorStop(1, 'rgba(30,45,8,0.55)');
  g.fillStyle = foot; g.fillRect(0, h - 40, w, 40);
  hg.fillStyle = 'rgba(255,255,255,0.35)'; hg.fillRect(0, 0, w, 6);

  // --- specks: tiny dark dots (more with age), each slightly pitted
  const specks = 120 + age * 900;
  for (let i = 0; i < specks; i++) {
    const cx = trand() * w, cy = trand() * h;
    const n = trand() < 0.15 ? 12 : 1; // occasional clusters
    for (let k = 0; k < n; k++) {
      const x = cx + (n > 1 ? trange(-14, 14) : 0), y = cy + (n > 1 ? trange(-30, 30) : 0);
      const r = trange(0.5, 1.6 + age * 1.5);
      g.fillStyle = `rgba(${trand() < 0.5 ? '45,35,15' : '70,55,20'},${trange(0.25, 0.7)})`;
      g.beginPath(); g.ellipse(x, y, r, r * trange(1, 2.4), 0, 0, Math.PI * 2); g.fill();
      hg.fillStyle = 'rgba(0,0,0,0.35)';
      hg.beginPath(); hg.arc(x, y, r, 0, Math.PI * 2); hg.fill();
    }
  }

  // --- age: yellow-brown weathering streaks and grey-green lichen patches
  if (age > 0) {
    for (let i = 0; i < 10 * age; i++) {
      const x = trand() * w, y = trand() * h, len = trange(120, 420);
      g.fillStyle = `rgba(150,120,55,${trange(0.08, 0.2)})`;
      wrapDraw(w, x, (xx) => { g.beginPath(); g.ellipse(xx, y, trange(4, 14), len / 2, 0, 0, Math.PI * 2); g.fill(); });
    }
    for (let p = 0; p < 6 * age; p++) {
      const cx = trand() * w, cy = trange(h * 0.3, h);
      const spread = trange(20, 60);
      for (let k = 0; k < 140; k++) {
        const a = trand() * Math.PI * 2, d = Math.pow(trand(), 0.6) * spread;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 1.6;
        const r = trange(1, 4.5);
        const col = trand() < 0.5 ? `rgba(196,198,170,${trange(0.25, 0.55)})` : `rgba(160,170,120,${trange(0.2, 0.45)})`;
        wrapDraw(w, x, (xx) => {
          g.fillStyle = col; g.beginPath(); g.arc(xx, y, r, 0, Math.PI * 2); g.fill();
          hg.fillStyle = 'rgba(255,255,255,0.25)'; hg.beginPath(); hg.arc(xx, y, r, 0, Math.PI * 2); hg.fill();
          rg.fillStyle = 'rgb(0,235,0)'; rg.beginPath(); rg.arc(xx, y, r, 0, Math.PI * 2); rg.fill();
        });
      }
    }
  }

  return {
    map: toTexture(cc, true),
    normalMap: toTexture(normalFromHeight(hc, 3.2), false),
    roughnessMap: toTexture(rc, false),
  };
}

/** Node ridge skin: dark olive-brown with fine radial fibres; v runs bottom → top of the ridge. */
function nodeSkin() {
  const w = 512, h = 64;
  const [cc, g] = makeCanvas(w, h);
  const [hc, hg] = makeCanvas(w, h);
  const grad = g.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, '#344510');
  grad.addColorStop(0.35, '#3e3a13');
  grad.addColorStop(0.55, '#28230b');
  grad.addColorStop(0.75, '#4b4b1c');
  grad.addColorStop(1, '#364a12');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) {
    const x = trand() * w;
    g.fillStyle = `rgba(${trand() < 0.5 ? '25,20,5' : '170,160,90'},${trange(0.08, 0.25)})`;
    g.fillRect(x, 0, trange(0.5, 1.5), h);
    hg.fillStyle = `rgba(0,0,0,${trange(0.1, 0.3)})`;
    hg.fillRect(x, 0, 1, h);
  }
  return { map: toTexture(cc, true), normalMap: toTexture(normalFromHeight(hc, 2), false) };
}

/** Papery culm sheath: straw-tan with dense parallel striations and dark hair specks. */
function sheathSkin() {
  const w = 512, h = 512;
  const [cc, g] = makeCanvas(w, h);
  const [hc, hg] = makeCanvas(w, h);
  const grad = g.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, '#4c3d1c');
  grad.addColorStop(0.5, '#7a6436');
  grad.addColorStop(1, '#977f52');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) {
    const x = trand() * w;
    const dark = trand() < 0.55;
    g.fillStyle = dark ? `rgba(70,50,20,${trange(0.08, 0.3)})` : `rgba(235,215,160,${trange(0.06, 0.2)})`;
    g.fillRect(x, 0, trange(0.4, 1.6), h);
    hg.fillStyle = dark ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.2)';
    hg.fillRect(x, 0, 1, h);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(50,35,15,${trange(0.2, 0.6)})`;
    g.fillRect(trand() * w, trand() * h * 0.7, 0.8, trange(2, 6));
  }
  // weathered darker blotches
  for (let i = 0; i < 18; i++) {
    g.fillStyle = `rgba(80,60,25,${trange(0.1, 0.25)})`;
    g.beginPath(); g.ellipse(trand() * w, trand() * h, trange(10, 40), trange(30, 120), 0, 0, Math.PI * 2); g.fill();
  }
  return { map: toTexture(cc, true), normalMap: toTexture(normalFromHeight(hc, 2.5), false) };
}

/**
 * Bamboo leaf skin. uv.x across the blade, uv.y base(0) → tip(1); canvas bottom = base.
 * variant: 'fresh' | 'mature' | 'dry' (yellowing tip and margins)
 */
function leafSkin(variant) {
  const w = 128, h = 512;
  const [cc, g] = makeCanvas(w, h);
  const [hc, hg] = makeCanvas(w, h);
  const cols = {
    fresh:  ['#365812', '#4b731b', '#5f8724', '#709430'],
    mature: ['#1f3c0a', '#2f5212', '#3f6418', '#4f7020'],
    dry:    ['#2c4810', '#44661a', '#73762c', '#987e40'],
  }[variant].map((c) => brandTint(c, 0.15));
  const grad = g.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, cols[0]);
  grad.addColorStop(0.35, cols[1]);
  grad.addColorStop(0.8, cols[2]);
  grad.addColorStop(1, cols[3]);
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h);

  // margins slightly lighter (leaf edges catch light) / browner when dry
  const edge = g.createLinearGradient(0, 0, w, 0);
  const ec = variant === 'dry' ? '150,120,50' : '170,190,90';
  edge.addColorStop(0, `rgba(${ec},0.5)`); edge.addColorStop(0.12, `rgba(${ec},0)`);
  edge.addColorStop(0.88, `rgba(${ec},0)`); edge.addColorStop(1, `rgba(${ec},0.5)`);
  g.fillStyle = edge; g.fillRect(0, 0, w, h);

  // parallel secondary veins + grooves
  const veins = 14;
  for (let i = 1; i < veins; i++) {
    if (Math.abs(i - veins / 2) < 0.5) continue;
    const x = (i / veins) * w;
    const strong = i % 3 === 0;
    g.strokeStyle = `rgba(175,200,110,${strong ? 0.16 : 0.07})`;
    g.lineWidth = strong ? 1.4 : 0.8;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    hg.strokeStyle = `rgba(0,0,0,${strong ? 0.5 : 0.3})`;
    hg.lineWidth = strong ? 1.6 : 1;
    hg.beginPath(); hg.moveTo(x, 0); hg.lineTo(x, h); hg.stroke();
  }
  // tessellation cross-veinlets (characteristic of bamboo leaves)
  for (let i = 0; i < 700; i++) {
    const x = trand() * w, y = trand() * h;
    g.fillStyle = 'rgba(30,60,10,0.12)';
    g.fillRect(x, y, trange(3, 9), 0.7);
  }
  // raised, pale midrib
  g.strokeStyle = 'rgba(190,205,125,0.5)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
  const mid = hg.createLinearGradient(w / 2 - 6, 0, w / 2 + 6, 0);
  mid.addColorStop(0, 'rgba(255,255,255,0)'); mid.addColorStop(0.5, 'rgba(255,255,255,0.9)'); mid.addColorStop(1, 'rgba(255,255,255,0)');
  hg.fillStyle = mid; hg.fillRect(w / 2 - 6, 0, 12, h);

  // dry: browning tip and a few necrotic spots on the margin
  if (variant === 'dry') {
    const tip = g.createLinearGradient(0, 0, 0, h * 0.22);
    tip.addColorStop(0, 'rgba(140,105,45,0.9)'); tip.addColorStop(1, 'rgba(140,105,45,0)');
    g.fillStyle = tip; g.fillRect(0, 0, w, h * 0.22);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(110,80,30,${trange(0.3, 0.6)})`;
      g.beginPath(); g.ellipse(trand() < 0.5 ? trange(0, 22) : trange(w - 22, w), trange(0, h * 0.6), trange(3, 8), trange(6, 18), 0, 0, Math.PI * 2); g.fill();
    }
  }
  // fine speckle
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(${trand() < 0.5 ? '20,40,5' : '200,220,140'},${trange(0.05, 0.15)})`;
    g.fillRect(trand() * w, trand() * h, 1.2, 1.2);
  }
  return {
    map: toTexture(cc, true, false),
    normalMap: toTexture(normalFromHeight(hc, 2.2, false), false, false),
  };
}

/* ---------------- Materials ---------------- */
function culmMaterial(palette, age) {
  const s = culmSkin(palette, age);
  return new THREE.MeshPhysicalMaterial({
    map: s.map, normalMap: s.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: s.roughnessMap, roughness: 1, metalness: 0,
    clearcoat: 0.08, clearcoatRoughness: 0.7,
  });
}
// [0] aged base skin, [1..3] fresh/mature variations for the hero culm
const culmMaterials = [
  culmMaterial('aged', 1),
  culmMaterial('fresh', 0.15),
  culmMaterial('mature', 0.3),
  culmMaterial('fresh', 0.05),
];
// slimmer background culms: a touch more yellow-olive
const backCulmMaterials = [culmMaterial('aged', 0.8), culmMaterial('mature', 0.4), culmMaterial('aged', 0.3)];

const nodeSkinTex = nodeSkin();
const nodeMaterial = new THREE.MeshStandardMaterial({
  map: nodeSkinTex.map, normalMap: nodeSkinTex.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.75,
});
const sheathSkinTex = sheathSkin();
const sheathMaterial = new THREE.MeshStandardMaterial({
  map: sheathSkinTex.map, normalMap: sheathSkinTex.normalMap, roughness: 0.85, side: THREE.FrontSide,
});
// the sheath's inner face sits in the culm's shadow: unlit, darkened straw
const sheathInnerMaterial = new THREE.MeshBasicMaterial({ map: sheathSkinTex.map, color: 0x4a3e26, side: THREE.BackSide });
const branchMaterial = new THREE.MeshPhysicalMaterial({
  map: culmMaterials[3].map, normalMap: culmMaterials[3].normalMap, roughness: 0.68,
});

// Leaves: emissiveMap = colour map gives a soft "light through the blade" glow
const leafMaterials = [];
for (const variant of ['fresh', 'mature', 'mature', 'fresh', 'dry']) {
  const s = leafSkin(variant);
  for (const tint of [0xffffff, 0xd6dcbc]) {
    leafMaterials.push(new THREE.MeshStandardMaterial({
      map: s.map, normalMap: s.normalMap, normalScale: new THREE.Vector2(0.7, 0.7),
      emissive: 0xffffff, emissiveMap: s.map, emissiveIntensity: 0.1,
      color: tint, side: THREE.DoubleSide, roughness: 0.72, metalness: 0,
    }));
  }
}

/* ---------------- Geometry builders ---------------- */
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One internode, base at origin, extending along +Y, with a swelling near the top node. */
function internodeGeometry(rBottom, rTop, height, radialSegments = 40, heightSegments = 12) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, radialSegments, heightSegments, true);
  geo.translate(0, height / 2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / height;
    const swell = 1 + 0.07 * smooth(0.86, 1, t) + 0.03 * (1 - smooth(0, 0.1, t)) - 0.015 * Math.sin(Math.PI * t);
    p.setX(i, p.getX(i) * swell);
    p.setZ(i, p.getZ(i) * swell);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Node ridge: a lathe profile with the sheath-scar lip below and the rounded supranodal ridge above. */
function nodeGeometry(r, radialSegments = 56) {
  const prof = [
    [0.985, -0.16], [1.02, -0.09], [1.075, -0.035], [1.13, -0.012], [1.135, 0.0],
    [1.09, 0.018], [1.07, 0.05], [1.095, 0.1], [1.1, 0.135], [1.07, 0.18], [1.02, 0.24], [0.99, 0.28],
  ].map(([x, y]) => new THREE.Vector2(x * r, y * r));
  return new THREE.LatheGeometry(prof, radialSegments);
}

/** Papery culm sheath wrapping the base of an internode, its upper edge torn and peeling outward. */
function sheathGeometry(r, height) {
  const theta = Math.PI * trange(1.35, 1.8);
  const geo = new THREE.CylinderGeometry(r * 1.1, r * 1.16, height, 40, 10, true, trange(0, Math.PI * 2), theta);
  geo.translate(0, height / 2, 0);
  const p = geo.attributes.position;
  const tears = Array.from({ length: 5 }, () => [trand(), trange(0.1, 0.35)]);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    const t = Math.min(1, Math.max(0, y / height)); // clamp: pow() of a tiny negative is NaN
    const ang = (Math.atan2(z, x) / (Math.PI * 2) + 1) % 1;
    // ragged top: some columns are shorter
    let cut = 1;
    for (const [c, d] of tears) cut -= d * Math.max(0, 1 - Math.abs(ang - c) * 14);
    const yy = y * Math.max(0.35, cut); // shorten torn columns smoothly (no degenerate faces)
    const flare = 1 + Math.pow(t, 2.2) * 0.35 * (0.6 + 0.4 * Math.sin(ang * 31));
    p.setXYZ(i, x * flare, yy, z * flare);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Lanceolate bamboo leaf: length along +Z, width along X, drooping and folded on the midrib. */
const LEAF_GEO = (() => {
  const len = 1, wid = 0.17;
  const geo = new THREE.PlaneGeometry(1, 1, 6, 28);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const xn = p.getX(i) * 2;          // -1..1 across
    const t = p.getY(i) + 0.5;         // 0..1 along
    const width = wid * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85) * (0.25 + 0.75 * smooth(0, 0.08, t));
    const x = (xn * width) / 2;
    const z = t * len;
    const y = -t * t * len * 0.32 - Math.abs(xn) * width * 0.22 + Math.sin(t * 38) * 0.006 * Math.abs(xn); // droop + V-fold + wavy margin
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
})();


export {
  trand, trange, makeCanvas, normalFromHeight, toTexture, brandTint, smooth,
  culmMaterial, culmMaterials, backCulmMaterials, nodeMaterial, sheathMaterial, sheathInnerMaterial,
  branchMaterial, leafMaterials, internodeGeometry, nodeGeometry, sheathGeometry, LEAF_GEO,
};
