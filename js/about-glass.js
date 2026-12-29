// The opening of the About page (about-glass.css): a fluid sculpture of green glass, in Three.js.
//
// The form is one thick loop of glass, twisted along its length, whose centre
// line, thickness and surface all swell slowly (the vertex shader builds it,
// so it can keep changing). It is drawn twice: first its far walls, into a
// texture holding their direction and distance; then its near walls, which
// bend the view through the far wall, darken with the thickness of glass
// between the two, and reflect a photographer's soft boxes. The colour only
// ever runs along one ramp, pale lime to lime to botanical to forest, so
// there is no rainbow in it.
//
// It turns by itself, leans towards the pointer and, as the page scrolls,
// leaves with it and dissolves before the shoot's words arrive. With reduced
// motion it holds still. Without WebGL the opening is its words alone.
import * as THREE from 'three';

const hero = document.querySelector('.ag');
if (hero) {
  try { start(); } catch (error) { document.documentElement.classList.remove('ag-on'); console.info('About: no WebGL here, so no glass sculpture.', error.message); }
}

function start() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'ag-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  hero.append(canvas);

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const FOV = 28;
  const DISTANCE = 11;
  const HALF = Math.tan((FOV * Math.PI) / 360) * DISTANCE; // half the height seen

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 30);
  camera.position.z = DISTANCE;
  const far = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

  const uniforms = {
    uTime: { value: 0 },
    uFar: { value: far.texture },
    uSize: { value: new THREE.Vector2(1, 1) },
    uFade: { value: 1 },
  };

  const vertexShader = /* glsl */`
    uniform float uTime;
    varying vec3 vN;
    varying vec3 vP;
    const float TAU = 6.28318530718;

    // The centre line: a loop, folded out of its plane and breathing.
    vec3 line(float u) {
      float r = 1.06 + 0.2 * cos(2.0 * u + uTime * 0.31) + 0.07 * sin(3.0 * u - uTime * 0.23);
      return vec3(cos(u) * r, sin(u) * r * 1.06, 0.46 * sin(2.0 * u + 0.6 + uTime * 0.17) + 0.16 * cos(u - uTime * 0.2));
    }
    // A point of the surface: an oval carried along the line, turning as it
    // goes (three half turns, so its ends meet).
    vec3 surface(float u, float v) {
      vec3 c = line(u);
      vec3 t = normalize(line(u + 0.02) - line(u - 0.02));
      vec3 n = normalize(c - t * dot(c, t));
      vec3 b = cross(t, n);
      float turn = 1.5 * u + 0.35 * sin(uTime * 0.21);
      float wide = 0.6 + 0.13 * sin(u + 0.8 + uTime * 0.27);
      float thin = 0.3 + 0.09 * sin(2.0 * u - uTime * 0.33);
      float x = cos(v) * wide;
      float y = sin(v) * thin;
      vec3 p = c + n * (x * cos(turn) - y * sin(turn)) + b * (x * sin(turn) + y * cos(turn));
      return p + 0.06 * sin(p.yzx * 2.4 + uTime * vec3(0.4, 0.33, 0.37));
    }
    void main() {
      float u = uv.x * TAU;
      float v = uv.y * TAU;
      vec3 p = surface(u, v);
      vec3 du = surface(u + 0.012, v) - p;
      vec3 dv = surface(u, v + 0.02) - p;
      vec3 n = normalize(cross(du, dv));
      if (dot(n, p - line(u)) < 0.0) n = -n;
      vN = normalMatrix * n;
      vec4 view = modelViewMatrix * vec4(p, 1.0);
      vP = view.xyz;
      gl_Position = projectionMatrix * view;
    }`;

  const farMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    side: THREE.FrontSide, // the far walls: the strip's faces point inwards
    blending: THREE.NoBlending,
    fragmentShader: /* glsl */`
      varying vec3 vN;
      varying vec3 vP;
      void main() {
        vec3 n = normalize(vN);

        gl_FragColor = vec4(n, -vP.z);
      }`,
  });

  const glassMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    side: THREE.BackSide, // the near walls
    transparent: true,
    fragmentShader: /* glsl */`
      uniform sampler2D uFar;
      uniform vec2 uSize;
      uniform float uFade;
      varying vec3 vN;
      varying vec3 vP;

      const vec3 PALE = vec3(0.945, 0.988, 0.835);
      const vec3 LIME = vec3(0.784, 0.965, 0.357);   // #c8f65b
      const vec3 LEAF = vec3(0.353, 0.498, 0.227);   // #5a7f3a
      const vec3 FOREST = vec3(0.071, 0.231, 0.133); // #123b22

      vec3 ramp(float x) {
        vec3 c = mix(PALE, LIME, smoothstep(0.0, 0.34, x));
        c = mix(c, LEAF, smoothstep(0.3, 0.68, x));
        return mix(c, FOREST, smoothstep(0.62, 1.05, x));
      }
      // A soft-edged panel of light, seen in a direction.
      float panel(vec3 d, vec3 to, vec3 up, vec2 size, float soft) {
        vec3 x = normalize(cross(up, to));
        vec3 y = cross(to, x);
        float z = dot(d, to);
        if (z < 0.05) return 0.0;
        vec2 q = abs(vec2(dot(d, x), dot(d, y)) / z) - size;
        return (1.0 - smoothstep(-soft, soft, q.x)) * (1.0 - smoothstep(-soft, soft, q.y));
      }
      void main() {
        vec3 n = normalize(vN);
        vec3 look = normalize(vP);

        float facing = clamp(-dot(n, look), 0.0, 1.0);
        float depth = -vP.z;

        // Into the glass, through it, and out of the far wall.
        vec3 into = refract(look, n, 0.72);
        vec2 at = gl_FragCoord.xy / uSize + into.xy * 0.07 * vec2(uSize.y / uSize.x, 1.0);
        vec4 wall = texture2D(uFar, at);
        float found = step(7.5, wall.a);
        float thick = found * clamp(wall.a - depth, 0.0, 2.6);
        vec3 wn = found > 0.5 ? normalize(wall.rgb) : -n;
        vec3 out1 = refract(into, -wn, 1.36);
        if (dot(out1, out1) < 0.1) out1 = reflect(into, -wn);

        // What it sees there: a white studio with dark flags to the sides,
        // which is what draws the edges of clear glass.
        float flags = smoothstep(0.2, 0.85, abs(out1.x * 0.85 - out1.y * 0.45));
        float ground = smoothstep(0.05, -0.75, out1.y);
        float window = panel(out1, normalize(vec3(-0.15, 0.3, -1.0)), vec3(0.0, 1.0, 0.0), vec2(0.5, 0.36), 0.3);
        float swirl = 0.5 + 0.5 * sin(dot(out1, vec3(5.2, 4.1, 3.0)) + thick * 2.0);
        float rim = pow(1.0 - facing, 2.6);
        float tone = 0.14 + thick * 0.34 + flags * 0.46 + ground * 0.22 + swirl * 0.16 + rim * 0.34 - window * 0.34;
        vec3 color = ramp(tone);

        // What it reflects: the soft boxes, sharp, and a faint sky at grazing.
        vec3 r = reflect(look, n);
        float key = panel(r, normalize(vec3(-0.62, 0.72, 0.5)), vec3(0.0, 1.0, 0.0), vec2(0.42, 0.26), 0.05);
        float strip = panel(r, normalize(vec3(0.9, 0.25, 0.25)), vec3(0.0, 1.0, 0.0), vec2(0.09, 0.8), 0.04);
        float low = panel(r, normalize(vec3(-0.2, -0.8, 0.45)), vec3(0.0, 0.0, 1.0), vec2(0.7, 0.1), 0.08);
        float fresnel = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
        color = mix(color, vec3(1.0), clamp(key * 0.86 + strip * 0.7, 0.0, 0.92));
        color = mix(color, PALE, low * 0.4);
        color = mix(color, mix(LEAF, vec3(1.0), smoothstep(-0.2, 0.7, r.y)), fresnel * 0.5);

        // The thinnest glass lets a little of the page through.
        float alpha = mix(0.88, 1.0, smoothstep(0.1, 0.4, tone)) * uFade;
        gl_FragColor = vec4(color, alpha);
      }`,
  });

  const small = matchMedia('(max-width: 56rem)');
  // The strip of quads the vertex shader wraps into the loop.
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, small.matches ? 200 : 300, small.matches ? 64 : 96), glassMaterial);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let W = 0;
  let H = 0;
  let place = { x: 0, y: 0, size: 1 };
  const words = hero.querySelector('.ag-words');
  function measure() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    const compact = small.matches;
    renderer.setPixelRatio(Math.min(compact ? 1.75 : 1.6, devicePixelRatio || 1));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    uniforms.uSize.value.copy(size);
    far.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
    const wide = HALF * camera.aspect;
    if (compact) {
      // Between the header and the words, as large as fits.
      const top = 76;
      const foot = words.offsetTop;
      place = { x: 0, y: HALF * (1 - (top + foot) / H), size: Math.min((HALF * (foot - top)) / H / 2.05, wide * 0.5) };
    } else {
      // The right half, beside the words.
      place = { x: wide * 0.48, y: -HALF * 0.04, size: Math.min(HALF * 0.45, wide * 0.29) };
    }
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', event => {
    pointer.tx = (event.clientX / innerWidth) * 2 - 1;
    pointer.ty = (event.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  let clock = 6; // seconds of movement so far (6: a good first pose)
  let last = 0;
  let frame = 0;
  let begun = 0;
  function draw(now) {
    frame = 0;
    const p = scrollY / (hero.offsetHeight || 1); // 0 in the hero, 1 once it has gone
    if (p > 0.95 || document.hidden) { last = 0; canvas.hidden = p > 0.95; return; }
    if (canvas.hidden) canvas.hidden = false;
    // The words fade out below the header as they leave.
    const gone = Math.round(-words.getBoundingClientRect().top);
    words.style.maskImage = words.style.webkitMaskImage = gone > -150 ? `linear-gradient(transparent ${gone + 84}px, #000 ${gone + 150}px)` : '';
    const still = reduced.matches;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    begun ||= now;
    if (!still) clock += dt;
    const ease = 1 - Math.exp(-dt * 3.5);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    const px = still ? 0 : pointer.x;
    const py = still ? 0 : pointer.y;
    const enter = still ? 1 : 1 - (1 - clamp((now - begun) / 1900)) ** 4;

    uniforms.uTime.value = clock;
    uniforms.uFade.value = smooth(enter * 1.4) * (1 - smooth((p - 0.3) / 0.55));
    // It leaves with the page, lagging a little.
    mesh.position.set(
      place.x + px * 0.16,
      place.y - py * 0.12 + HALF * 2 * (p - Math.max(0, p - 0.3) * 0.3) - (1 - enter) * 0.7,
      0,
    );
    mesh.scale.setScalar(place.size * (0.82 + 0.18 * enter) * (1 + 0.12 * smooth(p)));
    mesh.rotation.set(
      -0.3 + Math.sin(clock * 0.19) * 0.24 + py * 0.2 + p * 0.7,
      0.35 + Math.sin(clock * 0.15 + 1) * 0.42 + px * 0.28 + p * 0.5,
      clock * 0.09 + (1 - enter) * 0.6 + p * 0.5,
    );

    mesh.material = farMaterial;
    renderer.setRenderTarget(far);
    renderer.clear();
    renderer.render(scene, camera);
    mesh.material = glassMaterial;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    if (!still) wake();
  }
  function wake() { if (!frame) frame = requestAnimationFrame(draw); }

  measure();
  wake();
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { measure(); wake(); });
  document.fonts.ready.then(() => { measure(); wake(); });
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', wake);
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
}
