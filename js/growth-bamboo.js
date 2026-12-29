// The bamboo of the About page (js/about-growth.js drives it).
//
// The ground is y = 0 and the culm begins, under it, at SEED_Y. Everything is
// built once and grown in the vertex shaders by how tall the culm is (uTop)
// and how far the roots have spread (uRoot), so growing costs nothing.
//
// A frame is drawn in layers: the far and the middle of the grove, small and
// blurred; then the culm we follow, sharp; then one last pass that paints the
// paper, the ground and the haze, lays the layers on it and adds the grain and
// the vignette. Fog is written into each layer's alpha, so whatever is far
// away dissolves into exactly the colour the chapter has behind it.
import * as THREE from 'three';

// Worth tuning -------------------------------------------------------------------
export const LOOK = {
  exposure: 1.12,
  key: 2.5, // warm, from the upper left
  rim: 3.4, // cool, from behind on the right
  env: 0.6, // the soft studio all round
  grain: 0.028,
  vignette: 0.34, // on the dark chapters; a seventh of it on paper
  blurFar: 2.4,
  blurMid: 1.15,
  fog: 0.24, // how much is lost at the distance of the culm, and beyond
  ratio: 1.5, // the most pixels per pixel, wide screens and phones
  ratioNarrow: 1.25,
};

const FOV = 28;
export const TAN = Math.tan((FOV * Math.PI) / 360);
export const SEED_Y = -3.2;
export const TALL = 17;
// The joints. Close together underground, then further and further apart.
const NODES = [-3.05, -2.7, -2.35, -2.0, -1.66, -1.33, -1.0, -0.68, -0.36, 0.0, 0.5, 1.4, 2.55, 4.0, 5.65, 7.4, 9.2, 10.95, 12.65, 14.25, 15.7];
export const JOINTS = NODES.filter(y => y > 0);

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 90210;
const rnd = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const range = (a, b) => a + (b - a) * rnd();

// The culm is not quite straight.
const bendX = y => 0.008 * y + 0.15 * (Math.sin(0.23 * y + 0.4) - Math.sin(0.4));
const bendZ = y => 0.1 * Math.sin(0.19 * y);
// Its thickness, without the joints (the same sum in GIRTH, below).
const girth = y => 0.31 * (1 - 0.4 * clamp(y / TALL)) * lerp(0.3, 1, smoothstep(-2.0, 0.5, y));

// Growing a joint at a time: each length shoots up, then settles.
export function settle(top) {
  const i = NODES.findIndex(y => y > top);
  if (i < 1) return top;
  const a = NODES[i - 1];
  const b = NODES[i];
  const t = (top - a) / (b - a);
  return a + (b - a) * lerp(t, 1 - (1 - t) ** 3, 0.6);
}

// Pictures, drawn once ---------------------------------------------------------------
function sheet(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  return c;
}
function texture(canvas, colour) {
  const t = new THREE.CanvasTexture(canvas);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// Slopes of a grey height picture, as a normal map.
function slopes(canvas, strength) {
  const { width: w, height: h } = canvas;
  const src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  return texture(sheet(w, h, g => {
    const out = g.createImageData(w, h);
    const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
        const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
        const n = 127 / Math.hypot(dx, dy, 255) ;
        const i = (y * w + x) * 4;
        out.data[i] = 128 + dx * n;
        out.data[i + 1] = 128 + dy * n;
        out.data[i + 2] = 128 + 255 * n;
        out.data[i + 3] = 255;
      }
    }
    g.putImageData(out, 0, 0);
  }));
}
function streaks(g, w, h, count, dark, light, power, long = 0.9) {
  for (let i = 0; i < count; i++) {
    const tall = h * range(0.15, long);
    const y = range(-0.2, 1) * h;
    const x = rnd() * w;
    const fade = g.createLinearGradient(0, y, 0, y + tall);
    const c = rnd() > 0.5 ? dark : light;
    const a = range(0.25, 1) * power;
    fade.addColorStop(0, `rgb(${c} / 0)`);
    fade.addColorStop(0.5, `rgb(${c} / ${a})`);
    fade.addColorStop(1, `rgb(${c} / 0)`);
    g.fillStyle = fade;
    g.fillRect(x, y, range(0.6, 2.4), tall);
  }
}
function blots(g, w, h, count, colour, power, size) {
  for (let i = 0; i < count; i++) {
    const r = range(0.3, 1) * size;
    const x = rnd() * w;
    const y = rnd() * h;
    g.save();
    g.translate(x, y);
    g.scale(range(0.35, 0.8), range(1, 2.4));
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, r);
    const a = range(0.3, 1) * power;
    fade.addColorStop(0, `rgb(${colour} / ${a})`);
    fade.addColorStop(1, `rgb(${colour} / 0)`);
    g.fillStyle = fade;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
}
const band = (g, w, y0, y1, colour, a0, a1) => {
  const fade = g.createLinearGradient(0, y0, 0, y1);
  fade.addColorStop(0, `rgb(${colour} / ${a0})`);
  fade.addColorStop(1, `rgb(${colour} / ${a1})`);
  g.fillStyle = fade;
  g.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
};
// The skin of one length of culm: its foot at the bottom, the next joint on top.
function culmMaps(compact) {
  const W = compact ? 512 : 1024;
  const H = 1024;
  const map = texture(sheet(W, H, (g, w, h) => {
    const base = g.createLinearGradient(0, h, 0, 0);
    base.addColorStop(0, '#8b9250');
    base.addColorStop(0.07, '#79894a');
    base.addColorStop(0.3, '#667f41');
    base.addColorStop(0.7, '#6f8a49');
    base.addColorStop(0.92, '#86995a');
    base.addColorStop(1, '#939a5c');
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    blots(g, w, h, 46, '70 88 40', 0.2, h * 0.16);
    blots(g, w, h, 34, '164 172 104', 0.2, h * 0.14);
    streaks(g, w, h, compact ? 900 : 1700, '54 70 32', '182 190 130', 0.17);
    // Where it has been touched: small dark spots, a few scratches.
    blots(g, w, h, 70, '46 50 28', 0.34, 5);
    blots(g, w, h, 8, '52 50 30', 0.3, 16);
    g.strokeStyle = 'rgb(206 208 168 / 16%)';
    for (let i = 0; i < 16; i++) {
      g.lineWidth = range(0.5, 1.2);
      const x = rnd() * w;
      const y = rnd() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + range(-26, 26), y + range(20, 130));
      g.stroke();
    }
    // The wax under the joint, worn away unevenly, and the dark ring.
    band(g, w, 12, 92, '214 217 190', 0.62, 0);
    streaks(g, w, 130, 260, '104 122 66', '226 228 206', 0.28, 0.8);
    band(g, w, 0, 13, '63 79 38', 0.95, 0.7);
    band(g, w, h, h - 10, '63 79 38', 0.9, 0.2);
  }), true);
  const rough = texture(sheet(W / 2, H / 2, (g, w, h) => {
    g.fillStyle = 'rgb(150 150 150)';
    g.fillRect(0, 0, w, h);
    streaks(g, w, h, 500, '112 112 112', '206 206 206', 0.4);
    blots(g, w, h, 30, '196 196 196', 0.35, h * 0.1);
    band(g, w, 0, h * 0.11, '108 108 108', 0.75, 0);
    band(g, w, h, h * 0.93, '112 112 112', 0.7, 0);
  }));
  const normal = slopes(sheet(W, H, (g, w, h) => {
    g.fillStyle = 'rgb(128 128 128)';
    g.fillRect(0, 0, w, h);
    streaks(g, w, h, compact ? 1100 : 2200, '70 70 70', '186 186 186', 0.42);
    blots(g, w, h, 60, '84 84 84', 0.4, 6);
  }), 0.55);
  return { map, rough, normal };
}
// Papery sheath: straw, fibrous, flecked, darker towards its point.
function sheathMaps() {
  const map = texture(sheet(512, 512, (g, w, h) => {
    const base = g.createLinearGradient(0, h, 0, 0);
    base.addColorStop(0, '#a99a6b');
    base.addColorStop(0.35, '#a3935f');
    base.addColorStop(0.75, '#887a4e');
    base.addColorStop(1, '#5f6038');
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    blots(g, w, h, 30, '92 76 44', 0.34, 90);
    blots(g, w, h, 22, '196 184 140', 0.28, 80);
    streaks(g, w, h, 1300, '84 70 42', '206 194 150', 0.3, 1.1);
    blots(g, w, h, 170, '62 48 28', 0.5, 4.5);
    const edge = g.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, 'rgb(206 194 152 / 80%)');
    edge.addColorStop(0.07, 'rgb(206 194 152 / 0%)');
    edge.addColorStop(0.93, 'rgb(206 194 152 / 0%)');
    edge.addColorStop(1, 'rgb(206 194 152 / 80%)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
  }), true);
  const normal = slopes(sheet(512, 512, (g, w, h) => {
    g.fillStyle = 'rgb(128 128 128)';
    g.fillRect(0, 0, w, h);
    streaks(g, w, h, 900, '40 40 40', '214 214 214', 0.5, 1.2);
  }), 0.9);
  return { map, normal };
}
const blade = () => texture(sheet(128, 512, (g, w, h) => {
  const base = g.createLinearGradient(0, h, 0, 0);
  base.addColorStop(0, '#5d7440');
  base.addColorStop(0.6, '#6c8449');
  base.addColorStop(0.94, '#8a9558');
  base.addColorStop(1, '#a3945f');
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let x = 4; x < w; x += 7) {
    g.fillStyle = 'rgb(40 58 28 / 16%)';
    g.fillRect(x, 0, 1.4, h);
  }
  g.fillStyle = 'rgb(190 198 138 / 55%)';
  g.fillRect(w / 2 - 1.5, 0, 3, h);
}), true);

// Shader parts -----------------------------------------------------------------------
// Fog goes into alpha (see the top of the file); the roots also fade with
// their distance from the culm (FADE).
THREE.ShaderChunk.fog_fragment = /* glsl */`
  #ifdef USE_FOG
    float keep = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #ifdef FADE
      keep *= vFade;
    #endif
    gl_FragColor = vec4(gl_FragColor.rgb * keep, keep);
  #endif`;
const GIRTH = /* glsl */`
  uniform float uTop;
  float tipAt(float y) { return pow(smoothstep(0.0, 1.0, clamp((uTop - y) / 2.7, 0.0, 1.0)), 0.62); }
  float girthAt(float y) {
    return 0.31 * (1.0 - 0.4 * clamp(y / ${TALL.toFixed(1)}, 0.0, 1.0)) * mix(0.3, 1.0, smoothstep(-2.0, 0.5, y)) * tipAt(y);
  }\n`;
// Light coming through something thin from the lamp behind it.
const THROUGH = amount => /* glsl */`#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.98, 1.0, 0.72) * ${amount} * uRim * pow(max(0.0, dot(-normal, normalize(vec3(0.62, 0.42, -0.66)))), 1.4);`;

function culmMaterial(u, maps) {
  const m = new THREE.MeshPhysicalMaterial({
    map: maps.map, roughnessMap: maps.rough, normalMap: maps.normal, normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.94, clearcoat: 0.13, clearcoatRoughness: 0.4, specularIntensity: 0.7,
  });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = GIRTH + `attribute vec4 aR; attribute vec2 aC; varying float vY;\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `
        float yy = min(position.y, uTop);
        // The ring swells once the length above it is on its way.
        float ring = smoothstep(0.15, 1.3, uTop - position.y);
        float tip = tipAt(yy);
        float rr = (aR.x + aR.y * ring) * tip;
        float slope = (aR.z + aR.w * ring) * tip + aR.x * (tipAt(yy + 0.02) - tipAt(yy - 0.02)) / 0.04;
        vec3 objectNormal = normalize(vec3(position.x, -slope, position.z));`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position.x * rr + aC.x, yy, position.z * rr + aC.y);
        vY = yy;`);
    s.fragmentShader = `uniform float uTop; varying float vY;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Older and greyer at the foot, sage higher up; bleached under the
        // ground; paler where it has only just come out.
        diffuseColor.rgb *= mix(vec3(0.86, 0.87, 0.84), vec3(1.06, 1.07, 1.1), smoothstep(0.0, 11.0, vY));
        diffuseColor.rgb *= 1.0 + 0.07 * sin(vY * 1.7 + 0.6) * sin(vY * 0.53);
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
        diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.84);
        diffuseColor.rgb = mix(lum * vec3(1.28, 1.08, 0.72), diffuseColor.rgb, smoothstep(-0.7, 0.25, vY));
        diffuseColor.rgb = mix(diffuseColor.rgb, lum * vec3(1.5, 1.55, 0.95), 0.55 * (1.0 - smoothstep(0.3, 3.4, uTop - vY)));`);
  };
  return m;
}
// Twigs and leaves: they unfurl once the tip has passed them (aBirth), longer
// first and then wider, and then only just move.
function openingMaterial(u, m, leaf) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform float uTop; uniform float uTime; attribute float aBirth;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float open = smoothstep(aBirth, aBirth + 2.6, uTop);
        ${leaf ? `transformed.x *= open * open;
        transformed.y -= (1.0 - open) * position.z * position.z * 0.5;
        transformed.z *= open;
        float air = sin(uTime * 0.55 + aBirth * 7.0) + 0.5 * sin(uTime * 0.93 + aBirth * 13.0);
        transformed.y += air * 0.022 * position.z * position.z;
        transformed.x += air * 0.012 * position.z;` : 'transformed *= open;'}`);
    s.fragmentShader = 'uniform float uRim;\n' + s.fragmentShader;
    if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', THROUGH('0.42'));
  };
  return m;
}

// Shapes ----------------------------------------------------------------------------
// Around the joint at d = 0: the scar, a groove, then a low ridge above it.
const joint = d => 0.052 * Math.exp(-((d / 0.016) ** 2)) - 0.016 * Math.exp(-(((d - 0.032) / 0.014) ** 2)) + 0.036 * Math.exp(-(((d - 0.07) / 0.03) ** 2)) + 0.03 * Math.exp(-Math.abs(d) / 0.1);
function culmGeometry(around, fine) {
  const near = fine ? [-0.3, -0.16, -0.09, -0.05, -0.03, -0.018, -0.009, 0, 0.009, 0.018, 0.028, 0.04, 0.054, 0.07, 0.088, 0.11, 0.15, 0.22, 0.34] : [-0.12, -0.02, 0, 0.02, 0.07, 0.13];
  const rows = [SEED_Y];
  NODES.forEach((y, i) => {
    const next = NODES[i + 1] ?? TALL;
    const before = NODES[i - 1] ?? SEED_Y;
    for (const d of near) if (y + d > lerp(before, y, 0.5) && y + d < lerp(y, next, 0.5)) rows.push(y + d);
    for (const f of [0.5, 0.7]) if (next - y > 0.6) rows.push(lerp(y, next, f));
  });
  rows.push(TALL);
  rows.sort((a, b) => a - b);
  const bump = y => NODES.reduce((sum, n) => (Math.abs(y - n) < 0.6 ? sum + joint(y - n) : sum), 0);
  const pos = [];
  const normal = [];
  const uv = [];
  const radius = [];
  const centre = [];
  const idx = [];
  rows.forEach((y, j) => {
    let i = NODES.findIndex(n => n > y + 1e-6) - 1;
    if (i === -2) i = NODES.length - 1;
    const from = NODES[i] ?? SEED_Y;
    const to = NODES[i + 1] ?? TALL;
    const v = i + (y - from) / (to - from);
    const r = girth(y);
    const n = r * bump(y);
    const e = 0.004;
    const dr = (girth(y + e) - girth(y - e)) / (2 * e);
    const dn = (girth(y + e) * bump(y + e) - girth(y - e) * bump(y - e)) / (2 * e);
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      pos.push(Math.cos(a), y, Math.sin(a));
      normal.push(Math.cos(a), 0, Math.sin(a));
      uv.push((k / around) * 2, v);
      radius.push(r, n, dr, dn);
      centre.push(bendX(y), bendZ(y));
      if (j && k < around) {
        const q = j * (around + 1) + k;
        idx.push(q, q + 1, q - around - 1, q + 1, q - around, q - around - 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(radius, 4));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(centre, 2));
  g.setIndex(idx);
  return g;
}

// One sheath to each joint. Wrapped tight while the tip is inside it, which
// makes the tip; then it peels back a little. The low ones stay, the rest fall.
function sheathGeometry() {
  const across = 22;
  const along = 18;
  const pos = [];
  const uv = [];
  const at = [];
  const centre = [];
  const idx = [];
  JOINTS.forEach((y, s) => {
    const space = (JOINTS[s + 1] ?? TALL) - y;
    const stays = s < 4 || y === 9.2 ? 1 : 0;
    const heading = y === 9.2 ? 2.25 : s * 2.5 + 0.9;
    const first = pos.length / 3;
    for (let j = 0; j <= along; j++) {
      for (let i = 0; i <= across; i++) {
        pos.push((i / across) * 2 - 1, j / along, 0);
        uv.push(i / across, j / along);
        at.push(y + 0.012, Math.min(1.75, space * 1.05), heading, stays);
        centre.push(bendX(y), bendZ(y));
        if (j && i < across) {
          const k = first + j * (across + 1) + i;
          idx.push(k, k + 1, k - across - 1, k + 1, k - across, k - across - 1);
        }
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3)); // worked out in the shader
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(at, 4));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(centre, 2));
  g.setIndex(idx);
  return g;
}
function sheathMaterial(u, maps) {
  const m = new THREE.MeshPhysicalMaterial({ map: maps.map, normalMap: maps.normal, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.8, specularIntensity: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = GIRTH + `attribute vec4 aS; attribute vec2 aC;
      vec3 sheathAt(float q, float t) {
        float open = smoothstep(aS.x + 1.1, aS.x + 4.2, uTop);
        float gone = (1.0 - aS.w) * smoothstep(aS.x + 2.4, aS.x + 5.0, uTop);
        float tall = aS.y * mix(1.0, 0.6, open) * (1.0 - gone);
        float wide = 2.95 * pow(max(0.0, 1.0 - pow(t, 2.3)), 0.8) * mix(1.0, 0.7, open) + 0.012;
        float edge = abs(q);
        float y = aS.x + tall * t - open * tall * (0.12 * t * t + 0.1 * t * edge * edge);
        y = min(y, uTop + 0.22 * t);
        float r = girthAt(y) * 1.035 + 0.004 + 0.012 * t * (1.0 - gone);
        r += open * (1.0 - gone) * (0.03 * t + 0.16 * pow(t, 3.0) + 0.05 * pow(edge, 5.0) * t);
        r += 0.012 * pow(edge, 7.0) + 0.008 * sin(q * 9.0 + t * 7.0) * t * open;
        r *= step(aS.x, uTop); // nothing before its joint is there
        float a = aS.z + q * wide;
        return vec3(cos(a) * r + aC.x, y, sin(a) * r + aC.y);
      }\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `
        vec3 here = sheathAt(position.x, position.y);
        vec3 dq = sheathAt(position.x + 0.02, position.y) - sheathAt(position.x - 0.02, position.y);
        vec3 dt = sheathAt(position.x, min(1.0, position.y + 0.02)) - sheathAt(position.x, position.y - 0.02);
        vec3 objectNormal = normalize(cross(dt, dq) + vec3(1e-6, 0.0, 0.0));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = here;');
    s.fragmentShader = 'uniform float uRim;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', THROUGH('0.2'));
  };
  return m;
}

function leafGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 6, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const across = p.getX(i) * 2;
    const t = p.getY(i) + 0.5;
    const width = 0.135 * Math.sin(Math.PI * t ** 0.6) ** 0.8 * Math.min(1, 0.15 + t * 9);
    // A shallow trough along the midrib, a long droop, a slight twist.
    p.setXYZ(i, (across * width) / 2 + 0.05 * Math.sin(t * 2.6) * t, -0.3 * t ** 2.2 + Math.abs(across) * width * 0.16 + across * width * 0.22 * t, t);
  }
  g.computeVertexNormals();
  return g;
}
// Where the twigs and leaves of one culm go.
function foliage(from, sprays, scale, headingOf) {
  const twigs = [];
  const leaves = [];
  const o = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const at = new THREE.Vector3();
  const dir = new THREE.Vector3();
  let turn = rnd() * 6;
  for (const y of NODES) {
    if (y < from) continue;
    for (let k = 0; k < sprays; k++) {
      turn += 2.1 + rnd() * 0.8;
      const a = headingOf ? headingOf(turn) : turn;
      const length = range(0.9, 1.7) * scale;
      dir.set(Math.cos(a), range(0.35, 0.8), Math.sin(a)).normalize();
      const birth = y + 1.2 + rnd() * 1.2;
      const x = bendX(y);
      const z = bendZ(y);
      o.position.set(x, y + 0.05, z);
      o.quaternion.setFromUnitVectors(up, dir);
      o.scale.set(0.017 * scale, length, 0.017 * scale);
      o.updateMatrix();
      twigs.push({ matrix: o.matrix.clone(), birth });
      const n = 3 + Math.floor(rnd() * 4);
      for (let l = 0; l < n; l++) {
        const f = lerp(0.5, 1, l / (n - 1));
        at.copy(dir).multiplyScalar(length * f);
        o.position.set(x + at.x, y + 0.05 + at.y, z + at.z);
        const spread = a + (l % 2 ? 1 : -1) * range(0.15, 0.95);
        o.lookAt(o.position.x + Math.cos(spread), o.position.y + range(-0.75, 0.1), o.position.z + Math.sin(spread));
        o.rotateZ(range(-0.6, 0.6));
        o.scale.setScalar(range(0.62, 1.15) * scale);
        o.updateMatrix();
        leaves.push({ matrix: o.matrix.clone(), birth: birth + 0.5 + f });
      }
    }
  }
  return { twigs, leaves };
}
function instanced(geometry, material, list) {
  const g = geometry.clone();
  g.setAttribute('aBirth', new THREE.InstancedBufferAttribute(new Float32Array(list.map(x => x.birth)), 1));
  const mesh = new THREE.InstancedMesh(g, material, list.length);
  list.forEach((x, i) => mesh.setMatrixAt(i, x.matrix));
  mesh.frustumCulled = false;
  return mesh;
}

// The roots: eleven or so, thin, uneven, leaning away from the words. They
// leave the buried joints, turn down, branch, and end in hair.
function rootGeometry(count) {
  const C = [];
  const N = [];
  const R = [];
  const S = [];
  const T = [];
  const idx = [];
  function tube(start, heading, length, radius, birth, depth) {
    const hair = depth === 3;
    const around = hair ? 3 : 6;
    const steps = hair ? 3 : 9;
    const rows = hair ? 4 : depth ? 18 : 40;
    const wander = hair ? 0.5 : 0.3;
    const points = [start.clone()];
    const p = start.clone();
    const d = heading.clone();
    for (let i = 0; i < steps; i++) {
      d.x += range(-wander, wander);
      d.y += range(-wander, wander * 0.75) - (hair ? 0 : 0.06);
      d.z += range(-wander, wander);
      d.normalize();
      p.addScaledVector(d, (length / steps) * range(0.7, 1.3));
      points.push(p.clone());
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const frames = curve.computeFrenetFrames(rows, false);
    const first = C.length / 3;
    const span = length * 0.15; // longer roots take longer
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const c = curve.getPointAt(t);
      const knot = hair ? 1 : 1 + 0.12 * Math.sin(t * length * 9 + birth * 50);
      for (let i = 0; i <= around; i++) {
        const a = (i / around) * Math.PI * 2;
        const n = frames.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[j], Math.sin(a));
        C.push(c.x, c.y, c.z);
        N.push(n.x, n.y, n.z);
        R.push(radius * lerp(1, 0.07, t ** 0.75) * knot);
        S.push(birth + t * span);
        T.push(depth * 0.25 + t * 0.35);
        if (j && i < around) {
          const k = first + j * (around + 1) + i;
          idx.push(k, k - around - 1, k + 1, k + 1, k - around - 1, k - around);
        }
      }
    }
    if (hair) return;
    const fork = (t, share, next) => {
      const side = new THREE.Vector3(range(-1, 1), range(-1, 0.35), range(-1, 1)).normalize();
      tube(curve.getPointAt(t), curve.getTangentAt(t).lerp(side, next === 3 ? 0.85 : 0.5).normalize(), next === 3 ? range(0.1, 0.34) : length * share, next === 3 ? 0.0042 : radius * 0.45, birth + t * span + 0.03, next);
    };
    if (depth === 0) for (let b = 0; b < 3; b++) fork(range(0.22, 0.8), range(0.25, 0.5), 1);
    if (depth === 1 && rnd() > 0.4) fork(range(0.3, 0.7), 0.45, 2);
    const hairs = Math.round(length * (depth ? 7 : 5));
    for (let h = 0; h < hairs; h++) fork(range(0.2, 0.97), 0, 3);
  }
  const wideOrder = [0.2, -0.5, 2.6, 0.75, -1.25, 1.5, -0.15, 3.5, -0.85, 2.0, 0.45, -1.7, 4.1];
  for (let i = 0; i < count; i++) {
    const y = -0.75 - ((i * 0.618) % 1) * 2.35;
    const a = wideOrder[i] + range(-0.2, 0.2);
    const left = Math.cos(a) < 0;
    const heading = new THREE.Vector3(Math.cos(a), range(-0.75, 0.02) - (left ? 0.45 : 0), Math.sin(a) * 0.75).normalize();
    const r = girth(y) * 0.8;
    const start = new THREE.Vector3(bendX(y) + Math.cos(a) * r, y, bendZ(y) + Math.sin(a) * r);
    tube(start, heading, range(1.9, 4.3) * (left ? 0.62 : 1), range(0.019, 0.034), (i / count) * 0.42, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 1));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
  g.setIndex(idx);
  return g;
}
function rootMaterial(u) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.85, specularIntensity: 0.35 });
  m.defines.FADE = '';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform float uRoot; attribute float aR; attribute float aS; attribute float aT; varying float vT; varying float vFade; varying vec3 vAt;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `
        // A fine tip first; it fills out behind.
        float age = uRoot - aS;
        vec3 transformed = position + normal * aR * smoothstep(0.0, 0.03, age) * mix(0.35, 1.0, smoothstep(0.05, 0.6, age));
        vT = aT;
        vAt = position;
        vec2 off = vec2(position.x * (position.x < 0.0 ? 1.45 : 0.82), (position.y + 1.8) * 0.8);
        vFade = (1.0 - smoothstep(0.9, 3.0, length(off))) * smoothstep(-3.4, -0.2, position.z);`);
    s.fragmentShader = 'varying float vT; varying float vFade; varying vec3 vAt;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grit = fract(sin(dot(floor(vAt * 46.0), vec3(12.9, 78.2, 37.7))) * 43758.5);
        diffuseColor.rgb = mix(vec3(0.50, 0.44, 0.30), vec3(0.22, 0.185, 0.105), clamp(vT, 0.0, 1.0)) * mix(0.78, 1.05, grit);`);
  };
  return m;
}

// The shoot: a stout cone wrapped in pointed papery sheaths, lower over upper.
const SHOOT = 1.95;
function shootGirth(y) {
  if (y < -0.1) return lerp(0.07, 0.5, (1 - Math.cos(Math.max(0, y + 1.1) * Math.PI)) / 2);
  return 0.5 * Math.max(0, 1 - ((y + 0.1) / (SHOOT + 0.1)) ** 1.25);
}
function shootGeometry() {
  const pos = [];
  const uv = [];
  const idx = [];
  const COUNT = 13;
  const across = 34;
  const along = 26;
  for (let s = 0; s < COUNT; s++) {
    const f = s / (COUNT - 1);
    const foot = lerp(-0.62, 1.16, f ** 0.9) + range(-0.03, 0.03);
    const high = lerp(0.86, 0.8, f) * range(0.92, 1.1);
    const heading = s * Math.PI * 0.79 + 0.9 + range(-0.2, 0.2);
    const flare = range(0.02, 0.085) * lerp(1, 0.55, f);
    const first = pos.length / 3;
    for (let j = 0; j <= along; j++) {
      const t = j / along;
      const half = Math.PI * 0.94 * (1 - t ** 1.9) ** 0.95 + 0.008;
      for (let i = 0; i <= across; i++) {
        const q = (i / across) * 2 - 1;
        const edge = Math.abs(q);
        const yy = foot + high * t - edge ** 2 * 0.12 * t;
        // Tight at the foot; the point leans away; the edges curl outwards.
        const r = shootGirth(yy) + 0.006 + lerp(0.034, 0.014, f) * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5)
          + flare * t ** 6 + 0.02 * edge ** 9 * (0.3 + t) + 0.004 * Math.sin(q * 11 + s) * t
          - 0.07 * (1 - smoothstep(-0.46, -0.16, yy)); // their feet sink into the stem
        const a = heading + q * half + 0.05 * Math.sin(s * 3 + t * 2);
        pos.push(Math.cos(a) * r, yy, Math.sin(a) * r);
        uv.push(i / across + s * 0.37, t);
        if (j && i < across) {
          const k = first + j * (across + 1) + i;
          idx.push(k, k + 1, k - across - 1, k + 1, k - across, k - across - 1);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// The last pass ------------------------------------------------------------------------
const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BLUR = /* glsl */`
  varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uStep;
  void main() {
    vec4 c = texture2D(tIn, vUv) * 0.1964;
    c += (texture2D(tIn, vUv + uStep * 1.41) + texture2D(tIn, vUv - uStep * 1.41)) * 0.2969;
    c += (texture2D(tIn, vUv + uStep * 3.29) + texture2D(tIn, vUv - uStep * 3.29)) * 0.0945;
    c += (texture2D(tIn, vUv + uStep * 5.18) + texture2D(tIn, vUv - uStep * 5.18)) * 0.0104;
    gl_FragColor = c;
  }`;
const FINISH = /* glsl */`
  varying vec2 vUv;
  uniform sampler2D tMain, tMid, tFar;
  uniform vec2 uSize;        // css pixels
  uniform float uPixel, uTime, uDark, uGround, uFootX, uCover, uClear, uSolo, uMid, uFar, uGrain, uVignette;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  vec3 show(vec3 c) {
    c = toneMapping(c);
    return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }
  vec3 lay(vec3 under, vec4 t, float much) {
    if (t.a < 0.003) return under;
    return mix(under, show(t.rgb / t.a), clamp(t.a, 0.0, 1.0) * much);
  }
  void main() {
    vec3 paper = vec3(247.0, 247.0, 242.0) / 255.0;
    vec3 forest = vec3(18.0, 59.0, 34.0) / 255.0;
    vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize; // from the top left
    float aspect = uSize.x / uSize.y;
    if (uSolo > 0.5) {
      vec4 t = texture2D(tMain, vUv);
      float a = clamp(t.a, 0.0, 1.0) * max(1.0 - uClear, smoothstep(84.0, 190.0, px.y));
      gl_FragColor = t.a < 0.003 ? vec4(0.0) : vec4(show(t.rgb / t.a) * a, a);
      return;
    }

    // Sky: paper, lit a little unevenly; or the dark of the grove, with the
    // light coming through it from behind.
    vec2 q = vec2((vUv.x - 0.68) * min(aspect, 1.3), vUv.y - 0.7);
    float light = exp(-dot(q, q) * 4.2) + 0.45 * exp(-dot(q * vec2(0.6, 1.0), q) * 1.6);
    vec3 day = paper * (1.0 - 0.055 * smoothstep(0.15, 0.95, length((vUv - vec2(0.5, 0.6)) * vec2(1.0, 0.9))));
    vec3 night = forest * 0.62 + light * vec3(0.235, 0.255, 0.18);
    night = mix(forest, night, smoothstep(0.0, 0.5, vUv.y));
    vec3 c = mix(day, night, uDark);

    // Ground: a long curve, heaped up a little around the shoot, crumbling.
    float off = (px.x / uSize.x - 0.5) / 0.62;
    float line = uGround + 0.022 * uSize.x * (1.0 - sqrt(max(0.0, 1.0 - off * off)));
    float heap = (px.x - uFootX) / (uSize.y * 0.2);
    line -= uCover * uSize.y * 0.02 * exp(-heap * heap);
    line -= (noise(vec2(px.x * 0.05, 3.0)) * 3.2 + noise(vec2(px.x * 0.21, 9.0)) * 2.6) * uCover;
    float deep = px.y - line;
    float below = smoothstep(-0.8, 0.8, deep) * (1.0 - uDark);
    c = mix(c, forest, below); // the site's own green, plain

    // The layers, never behind the header and lost in mist at the foot.
    float top = max(1.0 - uClear, smoothstep(84.0, 190.0, px.y)); // clear of the header
    float seen = (1.0 - uCover) * uSize.y * 2.2; // how far down into the ground we can see
    seen *= 1.0 + 99.0 * step(uCover, 0.001);
    float mist = mix(1.0, smoothstep(0.4, 0.72, vUv.y), uDark);
    float aside = mix(smoothstep(0.42, 0.85, vUv.x), mix(0.5, 1.0, smoothstep(0.1, 0.6, vUv.x)), uDark);
    if (uFar > 0.001) c = lay(c, texture2D(tFar, vUv), uFar * top * mist * aside * (1.0 - below));
    c += uDark * mist * light * 0.05;
    if (uMid > 0.001) c = lay(c, texture2D(tMid, vUv), uMid * top * mist * aside * (1.0 - below));
    c = lay(c, texture2D(tMain, vUv), top * mix(1.0, smoothstep(0.38, 0.66, vUv.y), uDark) * (1.0 - smoothstep(0.0, 1.0, deep) * smoothstep(0.25 * seen, seen + 1.0, deep)));

    // Lens and film. The foot of the dark stays the footer's own green.
    vec2 v = (vUv - 0.5) * vec2(1.0, 0.85);
    float shade = mix(uVignette * 0.14, uVignette, uDark) * (1.0 - below) * smoothstep(0.1, 0.62, dot(v, v) * 1.6);
    c *= 1.0 - shade * mix(1.0, smoothstep(0.0, 0.3, vUv.y), uDark);
    float film = fract(sin(dot(floor(px * uPixel) + fract(floor(uTime * 14.0) * 0.618) * 91.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    c += film * uGrain * mix(0.75, 1.0, uDark) * (1.0 - below);
    gl_FragColor = vec4(c, 1.0);
  }`;

// The scene ------------------------------------------------------------------------------
// solo: just the culm, over nothing, for other pages (js/services-hero.js): no
// grove, no ground, no paper; the page shows through.
export function makeBamboo(canvas, { compact, lite = false, solo = false }) {
  // Asked for here first, so that a browser without it fails quietly.
  const context = canvas.getContext('webgl2', { alpha: solo, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance' });
  if (!context) throw new Error('WebGL 2 is not available');
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: false, alpha: solo, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#000000', 0.02);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 160);

  // A dim studio: one large soft lamp, a cool strip behind, darker walls.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new THREE.Scene();
  const walls = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; void main() { gl_FragColor = vec4(mix(vec3(0.10, 0.13, 0.08), vec3(0.95, 1.0, 0.90), smoothstep(-0.55, 0.95, vP.y * 0.8 - vP.x * 0.45)), 1.0); }',
  }));
  room.add(walls);
  const lamp = (x, y, z, w, h, r, g, b) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  lamp(-8, 5, 6, 7, 11, 4.6, 4.3, 3.7);
  lamp(9, 2, -6, 2.4, 13, 4.2, 4.8, 5.2);
  scene.environment = pmrem.fromScene(room, 0.035).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight('#ffedd2', LOOK.key);
  key.position.set(-6, 6.5, 6);
  const rim = new THREE.DirectionalLight('#d9e9f2', LOOK.rim);
  rim.position.set(7, 4.5, -7);
  scene.add(key, rim);

  const uTime = { value: 0 };
  const uRim = { value: 1 };
  const uRoot = { value: 0 };
  const main = { uTop: { value: SEED_Y }, uTime, uRim };
  const close = { uTop: { value: 0 }, uTime, uRim };
  const grown = { uTop: { value: TALL + 4 }, uTime, uRim };

  const maps = culmMaps(compact);
  const paper = sheathMaps();
  const leafMap = blade();
  const leafShape = leafGeometry();
  const twigShape = new THREE.CylinderGeometry(0.35, 1, 1, 6).translate(0, 0.5, 0);
  const leafMaterial = u => openingMaterial(u, new THREE.MeshPhysicalMaterial({ map: leafMap, roughness: 0.62, specularIntensity: 0.5, side: THREE.DoubleSide }), true);
  const twigMaterial = u => openingMaterial(u, new THREE.MeshPhysicalMaterial({ color: '#75803f', roughness: 0.7 }), false);

  // The one we follow -----------------------------------------------------------------
  const follow = new THREE.Group();
  const culm = new THREE.Mesh(culmGeometry(compact ? 36 : 56, true), culmMaterial(main, maps));
  const sheaths = new THREE.Mesh(sheathGeometry(), sheathMaterial(main, paper));
  // Its leaves keep to the right, away from the words.
  const own = foliage(10.9, 2, 1, a => -0.35 + Math.sin(a * 1.7) * 1.25);
  const roots = new THREE.Mesh(rootGeometry(compact ? 9 : 11), rootMaterial({ uRoot }));
  follow.add(culm, sheaths, instanced(leafShape, leafMaterial(main), own.leaves), instanced(twigShape, twigMaterial(main), own.twigs), roots);
  // Where it begins, rounded off among the roots.
  const heel = new THREE.Mesh(new THREE.SphereGeometry(girth(SEED_Y) * 0.99, 28, 20), culm.material.clone());
  heel.material = new THREE.MeshPhysicalMaterial({ color: '#6d6244', roughness: 0.85 });
  heel.position.set(bendX(SEED_Y), SEED_Y, bendZ(SEED_Y));
  follow.add(heel);

  // The shoot it starts as.
  const core = [];
  for (let i = 0; i <= 40; i++) { const y = -1.1 + (i / 40) * (SHOOT + 1.1); core.push(new THREE.Vector2(Math.max(0.001, shootGirth(y)), y)); }
  const shoot = new THREE.Group();
  shoot.add(
    new THREE.Mesh(new THREE.LatheGeometry(core, 40), skinOf()),
    new THREE.Mesh(shootGeometry(), skinOf()),
  );
  function skinOf() {
      const m = new THREE.MeshPhysicalMaterial({ map: paper.map, normalMap: paper.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.8, specularIntensity: 0.5, side: THREE.DoubleSide });
      m.onBeforeCompile = s => {
        s.uniforms.uRim = uRim;
        s.vertexShader = 'varying float vY;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vY = position.y;');
        // Stained by the soil below the ground.
        s.fragmentShader = 'uniform float uRim; varying float vY;\n' + s.fragmentShader
          .replace('#include <color_fragment>', `#include <color_fragment>
            float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
            diffuseColor.rgb = mix(lum * vec3(0.95, 0.78, 0.5), diffuseColor.rgb * vec3(0.9, 0.88, 0.84), smoothstep(-0.55, 0.12, vY));`)
          .replace('#include <emissivemap_fragment>', THROUGH('0.2'));
      };
      return m;
  }
  follow.add(shoot);
  // Shaped in the shaders, so three cannot tell what is in view.
  follow.traverse(x => { x.frustumCulled = false; });
  scene.add(follow);

  // Dust in the light of the grove.
  const specks = compact ? 90 : 190;
  const dustAt = new Float32Array(specks * 3);
  const dustBy = new Float32Array(specks);
  for (let i = 0; i < specks; i++) {
    dustAt.set([range(-1, 1), range(-1, 1), range(-1, 0.55)], i * 3);
    dustBy[i] = rnd();
  }
  const dustShape = new THREE.BufferGeometry();
  dustShape.setAttribute('position', new THREE.BufferAttribute(dustAt, 3));
  dustShape.setAttribute('aBy', new THREE.BufferAttribute(dustBy, 1));
  const dustU = { uTime, uMuch: { value: 0 }, uSpan: { value: new THREE.Vector3(4, 2, 2) }, uScale: { value: 1 } };
  const dust = new THREE.Points(dustShape, new THREE.ShaderMaterial({
    uniforms: dustU,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform float uTime, uScale; uniform vec3 uSpan; attribute float aBy; varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * 0.006 * (0.4 + aBy) + 1.0, 2.0) - 1.0;
        p.x += 0.03 * sin(uTime * 0.2 + aBy * 40.0);
        vA = (0.25 + 0.75 * aBy) * (1.0 - smoothstep(0.7, 1.0, abs(p.y)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p * uSpan, 1.0);
        gl_PointSize = uScale * mix(1.4, 4.2, aBy * aBy);
      }`,
    fragmentShader: `uniform float uMuch; varying float vA;
      void main() {
        float a = uMuch * vA * smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vec3(0.62, 0.6, 0.44) * a, a);
      }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  // The grove ------------------------------------------------------------------------
  // Three depths. s is where a culm stands across the screen once we have
  // pulled back (-1 left edge, 1 right edge), so every screen gets its own.
  const slim = culmGeometry(compact ? 12 : 18, false);
  const END_D = 25.5;
  const depths = { near: [], mid: [], far: [] };
  const add = (layer, s, z, thick) => depths[layer].push({ s, z, thick, tall: range(0.96, 1.3), drop: range(-1.4, 1.2), turn: rnd() * 6.28, lean: range(-0.035, 0.035), tint: rnd() });
  [[-0.96, 3.5, 1.15], [0.62, -5, 0.8], [0.9, 4.5, 1.35], [0.13, -8, 0.62], [0.76, -3, 0.95], [-0.52, -8.5, 0.6], [1.03, -1, 1]].slice(0, compact ? 5 : 7).forEach(a => add('near', ...a));
  const scatter = (layer, n, z0, z1) => { for (let i = 0; i < n; i++) add(layer, lerp(-1.1, 1.1, ((i + range(-0.42, 0.42)) / (n - 1)) ** 0.86), range(z0, z1), range(0.62, 1.25)); };
  scatter('mid', compact ? 8 : 12, -11, -19);
  scatter('far', compact ? 10 : 16, -24, -44);
  const o = new THREE.Object3D();
  const colour = new THREE.Color();
  const layers = {};
  for (const name of solo ? [] : ['near', 'mid', 'far']) {
    const list = depths[name];
    const u = name === 'near' ? close : grown;
    const group = new THREE.Group();
    const culms = new THREE.InstancedMesh(slim, culmMaterial(u, maps), list.length);
    culms.frustumCulled = false;
    list.forEach((c, i) => culms.setColorAt(i, colour.setRGB(lerp(0.78, 1.12, c.tint), lerp(0.84, 1.04, c.tint), lerp(0.8, 0.94, c.tint))));
    group.add(culms);
    const sprays = name === 'far' ? null : list.map(() => foliage(name === 'near' ? 7 : 8.9, name === 'near' ? 2 : 1, 1.3));
    const leaves = sprays && instanced(leafShape, leafMaterial(u), sprays.flatMap(f => f.leaves));
    const twigs = sprays && instanced(twigShape, twigMaterial(u), sprays.flatMap(f => f.twigs));
    if (sprays) group.add(leaves, twigs);
    scene.add(group);
    layers[name] = { group, list, culms, sprays, leaves, twigs };
  }
  function plant(aspect, sx, far) {
    const m = new THREE.Matrix4();
    for (const { list, culms, sprays, leaves, twigs } of Object.values(layers)) {
      let l = 0;
      let t = 0;
      list.forEach((c, i) => {
        o.position.set((c.s - sx) * aspect * TAN * (far - c.z), c.drop, c.z);
        o.rotation.set(0, c.turn, c.lean);
        o.scale.set(c.thick, c.tall, c.thick);
        o.updateMatrix();
        culms.setMatrixAt(i, o.matrix);
        if (!sprays) return;
        for (const x of sprays[i].leaves) leaves.setMatrixAt(l++, m.multiplyMatrices(o.matrix, x.matrix));
        for (const x of sprays[i].twigs) twigs.setMatrixAt(t++, m.multiplyMatrices(o.matrix, x.matrix));
      });
      for (const x of [culms, leaves, twigs]) if (x) x.instanceMatrix.needsUpdate = true;
    }
  }

  // Where the layers are drawn -----------------------------------------------------------
  const target = samples => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
  const sharp = target(4);
  const soft = { mid: [target(0), target(0)], far: [target(0), target(0)] };
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  board.frustumCulled = false;
  const desk = new THREE.Scene();
  desk.add(board);
  const blur = new THREE.ShaderMaterial({ uniforms: { tIn: { value: null }, uStep: { value: new THREE.Vector2() } }, vertexShader: FULL, fragmentShader: BLUR, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
  const f = {};
  for (const name of ['tMain', 'tMid', 'tFar', 'uPixel', 'uTime', 'uDark', 'uGround', 'uFootX', 'uCover', 'uClear', 'uSolo', 'uMid', 'uFar', 'uGrain', 'uVignette']) f[name] = { value: 0 };
  f.tMain.value = sharp.texture;
  f.tMid.value = soft.mid[0].texture;
  f.tFar.value = soft.far[0].texture;
  f.uSize = { value: new THREE.Vector2(1, 1) };
  f.uTime = uTime;
  f.uVignette.value = LOOK.vignette;
  f.uSolo.value = solo ? 1 : 0;
  const finish = new THREE.ShaderMaterial({ uniforms: f, vertexShader: FULL, fragmentShader: FINISH, depthTest: false, depthWrite: false });
  const paint = (material, to) => { board.material = material; renderer.setRenderTarget(to); renderer.render(desk, flat); };

  let W = 1;
  let H = 1;
  let narrowed = false;
  const v = new THREE.Vector3();
  const api = {
    canvas,
    get lite() { return lite; },
    // For slower machines: no blur, no grain, fewer roots, fewer pixels.
    ease() {
      lite = true;
      roots.geometry.setDrawRange(0, Math.floor(roots.geometry.index.count * 0.6 / 3) * 3);
      if (W > 1) api.resize(W, H, narrowed);
    },
    // header: whether the page's header lies over the top of the picture.
    resize(w, h, narrow, end = { sx: 0.36, d: END_D }, header = true) {
      f.uClear.value = header ? 1 : 0;
      W = w;
      H = h;
      narrowed = narrow;
      const ratio = Math.min(lite ? 1 : narrow ? LOOK.ratioNarrow : LOOK.ratio, devicePixelRatio || 1);
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, H, false);
      const pw = Math.round(W * ratio);
      const ph = Math.round(H * ratio);
      sharp.setSize(pw, ph);
      for (const pair of Object.values(soft)) for (const t of pair) t.setSize(Math.ceil(pw / 3), Math.ceil(ph / 3));
      f.uSize.value.set(W, H);
      f.uPixel.value = ratio;
      f.uGrain.value = lite ? 0 : LOOK.grain;
      camera.aspect = W / H;
      api.end = end;
      plant(W / H, end.sx, end.d);
    },
    // Where a point on the culm is on the screen, in pixels.
    project(y) {
      v.set(bendX(y), y, bendZ(y)).project(camera);
      return { x: (v.x * 0.5 + 0.5) * W, y: (0.5 - v.y * 0.5) * H };
    },
    // k: camera height y, distance d, orbit turn; sx, sy where the culm stands
    // on the screen (-1 to 1); culm top, root spread, near grove height; dark,
    // back and cover, how much there is of each; the shoot.
    pose(k, seconds) {
      uTime.value = seconds;
      const x = bendX(clamp(k.y, 0, TALL)) * (k.y > 0 ? 1 : 0);
      camera.position.set(x + Math.sin(k.turn) * k.d, k.y + k.d * 0.03, Math.cos(k.turn) * k.d);
      camera.lookAt(x, k.y, 0);
      if (k.lean) camera.rotateZ(k.lean); // the whole picture, tipped over
      camera.setViewOffset(W, H, (-k.sx * W) / 2, (k.sy * H) / 2, W, H);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      scene.fog.density = LOOK.fog / k.d;
      const buried = smoothstep(0, -1.6, k.y);
      scene.environmentIntensity = LOOK.env * lerp(1, 0.5, Math.max(buried, k.dark * 0.75));
      key.intensity = LOOK.key * lerp(1, 0.62, Math.max(buried, k.dark));
      rim.intensity = LOOK.rim * lerp(0.75, 1.15, Math.max(buried, k.dark));
      uRim.value = lerp(0.9, 1.6, k.dark);

      main.uTop.value = k.top;
      uRoot.value = k.root;
      close.uTop.value = k.grove;
      roots.visible = heel.visible = k.root > 0.005 && k.y < 4;
      shoot.visible = k.shoot > 0.01;
      shoot.scale.set(k.shootWidth, k.shoot, k.shootWidth);
      dust.visible = !lite && !solo && k.dark > 0.01;
      dustU.uMuch.value = 0.16 * k.dark;
      dust.position.set(0, k.y, 0);
      dustU.uSpan.value.set(k.d * TAN * Math.max(1.2, W / H) * 1.5, k.d * TAN * 1.1, k.d * 0.3);
      dustU.uScale.value = renderer.getPixelRatio() * (H / 900);

      const foot = api.project(0);
      f.uGround.value = clamp(foot.y, -2 * H, 2 * H);
      f.uFootX.value = foot.x;
      f.uCover.value = k.cover;
      f.uDark.value = k.dark;
      f.uMid.value = k.back * lerp(0.3, 0.9, k.dark);
      f.uFar.value = k.back * lerp(0.26, 0.62, k.dark);
    },
    draw() {
      if (solo) {
        renderer.setRenderTarget(sharp);
        renderer.render(scene, camera);
        paint(finish, null);
        return;
      }
      const { near, mid, far } = layers;
      const only = layer => {
        follow.visible = layer === near;
        near.group.visible = layer === near && close.uTop.value > 0.05;
        mid.group.visible = layer === mid;
        far.group.visible = layer === far;
      };
      const mist = dust.visible;
      dust.visible = false;
      const density = scene.fog.density;
      for (const name of ['far', 'mid']) {
        if (f[name === 'far' ? 'uFar' : 'uMid'].value < 0.001) continue;
        only(layers[name]);
        // Fog counted from where the layer begins.
        scene.fog.density = density * (name === 'far' ? 0.8 : 0.7);
        const [a, b] = soft[name];
        renderer.setRenderTarget(a);
        renderer.render(scene, camera);
        if (lite) continue;
        const wide = name === 'far' ? LOOK.blurFar : LOOK.blurMid;
        for (const size of [wide, wide * 0.55]) {
          blur.uniforms.tIn.value = a.texture;
          blur.uniforms.uStep.value.set(size / a.width, 0);
          paint(blur, b);
          blur.uniforms.tIn.value = b.texture;
          blur.uniforms.uStep.value.set(0, size / a.height);
          paint(blur, a);
        }
      }
      scene.fog.density = density;
      only(near);
      dust.visible = mist;
      renderer.setRenderTarget(sharp);
      renderer.render(scene, camera);
      paint(finish, null);
    },
    dispose() { renderer.dispose(); renderer.forceContextLoss(); },
  };
  if (lite) api.ease();
  return api;
}
