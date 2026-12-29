import * as THREE from 'three';
import {
  backCulmMaterials, branchMaterial, culmMaterials, internodeGeometry, LEAF_GEO,
  leafMaterials, makeCanvas, nodeGeometry, nodeMaterial, smooth, toTexture,
} from './bamboo-kit.js';
import { makeGrove } from './bamboo-grove.js';
import { makeFocusPass } from './bamboo-focus.js';
import { walkFraction } from './walk-path.js';

const START_Z = 16;
const EYE_HEIGHT = Math.fround(0.06);
const FIELD_OF_VIEW = 36;
const PORTRAIT_BOUNDARY = 1.08;
const OPENING_MIST = new THREE.Color('#f7f7f2');
const GROVE_AIR = new THREE.Color('#dbe5cd');
// The culm the walk ends on: as slim as its neighbours in the grove, so it
// reads as one stalk among many rather than one set there on purpose.
const WALK_CULM = { x: 0.14, z: -37.1, radius: 0.6, tilt: -0.02, shift: 0, skin: 3 };

const STALKS = [
  { x: -0.99, portraitX: -1.53, z: 4.5, radius: 1.18, tilt: -0.23, shift: 0.42, skin: 1 },
  { x: -0.72, portraitX: -1.17, z: -3.1, radius: 0.75, tilt: 0.13, shift: -0.92, skin: 2 },
  { x: 0.75, portraitX: 1.26, z: -3.8, radius: 1.36, tilt: 0.14, shift: 0, skin: 3 },
  { x: 1.08, portraitX: 1.52, z: 3.2, radius: 1.19, tilt: -0.25, shift: -1.08, skin: 2 },
  { x: -0.57, portraitX: -0.94, z: -9.1, radius: 0.42, tilt: -0.06, shift: 0.56, skin: 1,
    sprigs: [
      { node: 4, size: 1.38, direction: 1, rise: 0.50 },
      { node: 2, size: 1.66, direction: 1, rise: 0.24 },
    ] },
  { x: -0.81, portraitX: -1.04, z: -12.8, radius: 0.51, tilt: 0.13, shift: -0.64, skin: 2,
    sprigs: [{ node: 3, size: 1.38, direction: 1, rise: 0.08 }] },
  { x: -0.68, portraitX: -0.96, z: -17.8, radius: 0.49, tilt: -0.15, shift: 1.07, skin: 3,
    sprigs: [{ node: 5, size: 1.52, direction: 1, rise: 0.22 }] },
  { x: -0.92, portraitX: -1.16, z: -21.3, radius: 0.64, tilt: 0.06, shift: 0.71, skin: 2 },
  { x: 0.56, portraitX: 0.93, z: -10.7, radius: 0.37, tilt: 0.07, shift: 1.36, skin: 2,
    sprigs: [
      { node: 4, size: 1.55, direction: -1, rise: 0.45 },
      { node: 2, size: 1.30, direction: -1, rise: -0.18 },
    ] },
  { x: 0.81, portraitX: 1.03, z: -13.4, radius: 0.48, tilt: -0.11, shift: -1.16, skin: 1,
    sprigs: [{ node: 3, size: 1.46, direction: -1, rise: 0.15 }] },
  { x: 0.68, portraitX: 0.97, z: -18.6, radius: 0.53, tilt: 0.14, shift: 0.37, skin: 3,
    sprigs: [{ node: 5, size: 1.48, direction: -1, rise: 0.14 }] },
  { x: 0.92, portraitX: 1.16, z: -22.1, radius: 0.61, tilt: -0.06, shift: -0.77, skin: 2 },
];
const OPENING_CULM = STALKS[2];
const NODE_HEIGHTS = [-13.4, -9.5, -5.3, -2.3, 2.6, 6.2, 10.4, 14.4];
const UP = new THREE.Vector3(0, 1, 0);

function makeSprig(sprig, radius, height, skin, compact) {
  const { direction, rise } = sprig;
  const size = sprig.size * (compact ? 0.78 : 1);
  const branch = new THREE.Group();
  branch.position.set(direction * radius * 0.83, height, radius * 0.48);

  const axis = new THREE.Vector3(direction * 0.9, rise + 0.16, 0.13).normalize();
  const twig = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.021, radius * 0.074, size, 6)
      .translate(0, size / 2, 0),
    branchMaterial,
  );
  twig.quaternion.setFromUnitVectors(UP, axis);
  branch.add(twig);

  // Alternating blades grow from the twig, with a longer leaf at its tip.
  const leaves = new THREE.InstancedMesh(LEAF_GEO, leafMaterials[skin <= 1 ? 0 : 3], 7);
  const blade = new THREE.Object3D();
  const leafAim = new THREE.Vector3();
  for (let i = 0; i < leaves.count; i++) {
    const t = i / (leaves.count - 1);
    const tip = i === leaves.count - 1;
    const alternate = i % 2 === 0 ? 1 : -1;
    blade.position.copy(axis).multiplyScalar(size * (0.14 + 0.84 * t));
    leafAim.set(direction * (tip ? 0.92 : 0.57 + t * 0.15), rise + (tip ? 0.02 : alternate * 0.57), alternate * 0.18);
    blade.lookAt(leafAim.add(blade.position));
    blade.rotateZ(alternate * direction * (1.07 + t * 0.32));
    blade.scale.setScalar(size * (tip ? 0.93 : 0.88 - t * 0.24));
    blade.updateMatrix();
    leaves.setMatrixAt(i, blade.matrix);
  }
  branch.add(leaves);
  return branch;
}

function disposeGeometry(obj) {
  if (obj.geometry && obj.geometry !== LEAF_GEO) obj.geometry.dispose();
  if (obj.isInstancedMesh) obj.dispose();
}

function makeStalk(spec, radial, longitudinal, macroSkin, heroNode, compact) {
  const group = new THREE.Group();
  const profile = (y) => spec.radius * (1 - 0.0036 * y + 0.015 * Math.sin(y * 0.7));
  const nodes = new THREE.InstancedMesh(nodeGeometry(1, radial), heroNode, NODE_HEIGHTS.length - 1);
  const collar = new THREE.Object3D();

  for (let i = 0; i < NODE_HEIGHTS.length - 1; i++) {
    const bottom = NODE_HEIGHTS[i] + spec.shift;
    const top = NODE_HEIGHTS[i + 1] + spec.shift;
    const startRadius = profile(bottom);
    const endRadius = profile(top);
    const material = (spec === WALK_CULM || spec === OPENING_CULM) && i === 3
      ? macroSkin
      : spec.z < 0 && i % 3 === 1
        ? backCulmMaterials[1]
        : culmMaterials[1 + ((spec.skin + i) % 3)];

    const internode = new THREE.Mesh(
      internodeGeometry(startRadius, endRadius, top - bottom, radial, longitudinal),
      material,
    );
    internode.position.y = bottom;
    internode.rotation.y = i * 0.78 + spec.skin * 0.65;
    group.add(internode);

    const collarRadius = endRadius * 0.98;
    collar.position.y = top;
    collar.rotation.y = internode.rotation.y;
    collar.scale.set(collarRadius, collarRadius * 0.56, collarRadius);
    collar.updateMatrix();
    nodes.setMatrixAt(i, collar.matrix);
  }
  group.add(nodes);

  for (const sprig of spec.sprigs ?? []) {
    const height = NODE_HEIGHTS[sprig.node] + spec.shift;
    group.add(makeSprig(sprig, profile(height), height, spec.skin, compact));
  }

  return group;
}

function makeDetailTexture() {
  const size = 192;
  const [canvas, context] = makeCanvas(size, size);
  context.fillStyle = '#808080';
  context.fillRect(0, 0, size, size);
  let seed = 5827;
  const random = () => {
    seed = seed * 48271 % 2147483647;
    return seed / 2147483647;
  };

  // Fine, broken fibres and wax flecks. Cross tile edges so they stay seamless
  // as the camera samples a small patch of the curved surface up close.
  for (let i = 0; i < 4200; i++) {
    const x = random() * size;
    const y = random() * size;
    const length = 0.8 + random() * random() * 18;
    const width = 0.3 + random() * 1.2;
    const shade = random() > 0.49 ? 233 : 25;
    context.fillStyle = `rgba(${shade},${shade},${shade},${0.08 + random() * 0.32})`;
    context.fillRect(x, y, width, length);
    if (y + length > size) context.fillRect(x, y - size, width, length);
    if (x + width > size) context.fillRect(x - size, y, width, length);
  }
  const texture = toTexture(canvas, false);
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function createBambooScene(canvas) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!context) return null;

  const rendererInfo = context.getExtension('WEBGL_debug_renderer_info');
  const rendererName = rendererInfo ? context.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL) : '';
  const software = /swiftshader|llvmpipe|softpipe|software/i.test(rendererName);
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  let shaderFailed = false;
  renderer.debug.onShaderError = () => { shaderFailed = true; };
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf7f7f2, 17, 45);
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.026, 65);
  const sky = new THREE.HemisphereLight(0xf6fff0, 0x4e6548, 1.58);
  const key = new THREE.DirectionalLight(0xfff7e1, 2.4);
  const fill = new THREE.DirectionalLight(0xedfff4, 0.8);
  const rim = new THREE.DirectionalLight(0xedf8df, 1.48);
  key.position.set(-9, 3.5, 11);
  fill.position.set(8, -3, 7);
  rim.position.set(7, 5, -10);
  scene.add(sky, key, fill, rim);

  // Only the hero's local materials change during the handoff. The Method uses
  // the same source textures, so the hero never mutates or disposes of those.
  const macroSkin = culmMaterials[3].clone();
  const detailTexture = makeDetailTexture();
  const detailAmount = { value: 0 };
  macroSkin.onBeforeCompile = (shader) => {
    shader.uniforms.bambooDetail = { value: detailTexture };
    shader.uniforms.bambooDetailAmount = detailAmount;
    shader.vertexShader = 'varying vec3 vBambooPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvBambooPosition = position;',
    );
    shader.fragmentShader = 'varying vec3 vBambooPosition;\nuniform sampler2D bambooDetail;\nuniform float bambooDetailAmount;\n'
      + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 detailUv = vec2(vBambooPosition.x * 3.3 + vBambooPosition.z * 2.1, vBambooPosition.y * 2.2);
        float fiberTone = texture2D(bambooDetail, detailUv).r - 0.5;
        diffuseColor.rgb *= 1.0 + fiberTone * bambooDetailAmount;
      `);
  };
  const heroNode = nodeMaterial.clone();
  heroNode.color.set(0xe2edd9);
  const stalks = STALKS.map((spec) => ({ spec, group: null }));
  const ray = new THREE.Raycaster(new THREE.Vector3(0, EYE_HEIGHT, START_Z), new THREE.Vector3(0, 0, -1));
  let radialSegments;
  let compact = false;
  let grove;
  let target;
  let surfaceZ = WALK_CULM.z + WALK_CULM.radius;
  let focusing;
  let focusPrepared = false;
  let drawingWidth;
  let drawingHeight;
  let walking = false;

  function prepareWalk() {
    if (grove) return;
    grove = makeGrove(compact, heroNode, makeSprig, WALK_CULM);
    scene.add(grove.group);
    target = makeStalk(WALK_CULM, compact ? 40 : 72, 16, macroSkin, heroNode, compact);
    target.position.set(WALK_CULM.x, 0, WALK_CULM.z);
    target.rotation.z = WALK_CULM.tilt;
    target.updateMatrixWorld(true);
    const contact = ray.intersectObject(target, true)[0];
    if (contact) surfaceZ = contact.point.z;
    target.visible = false;
    scene.add(target);
  }

  function sizeCanvas() {
    const pixelBudget = !walking ? 2800000 : software ? 260000 : 1600000;
    const pixelRatio = Math.sqrt(pixelBudget / (drawingWidth * drawingHeight));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.3 : 1.5, pixelRatio));
    renderer.setSize(drawingWidth, drawingHeight, false);
  }

  function resize(width, height) {
    drawingWidth = Math.max(width, 1);
    drawingHeight = Math.max(height, 1);
    camera.aspect = width / Math.max(height, 1);
    camera.fov = camera.aspect < 0.7 ? 41 : FIELD_OF_VIEW;
    camera.updateProjectionMatrix();
    const phone = width <= 540;
    compact = phone;
    sizeCanvas();

    const radial = phone ? 28 : 48;
    const distantRadial = phone ? 16 : 24;
    const longitudinal = phone ? 10 : 15;
    const distantLongitudinal = phone ? 5 : 7;
    const rebake = radialSegments !== radial;
    radialSegments = radial;
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const portrait = 1 - smooth(0.48, PORTRAIT_BOUNDARY, camera.aspect);

    for (const stalk of stalks) {
      const { spec } = stalk;
      if (rebake) {
        if (stalk.group) {
          scene.remove(stalk.group);
          stalk.group.traverse(disposeGeometry);
        }
        const distant = spec.z < -8;
        stalk.group = makeStalk(
          spec, distant ? distantRadial : radial, distant ? distantLongitudinal : longitudinal,
          macroSkin, heroNode, phone,
        );
        scene.add(stalk.group);
      }

      const screenX = THREE.MathUtils.lerp(spec.x, spec.portraitX, portrait);
      const halfWidth = (START_Z - spec.z) * tangent * camera.aspect;
      stalk.group.position.set(screenX * halfWidth, 0, spec.z);
      stalk.group.rotation.z = spec.tilt * (1 - 0.67 * portrait);
    }
  }

  function render(progress) {
    if (progress > 0 && !grove) prepareWalk();
    const useWalkBudget = walking ? progress > 0 : progress > 0.085;
    if (walking !== useWalkBudget) {
      // Use full resolution at the opening frame and limit fill cost during the walk.
      walking = useWalkBudget;
      sizeCanvas();
    }
    const clearing = smooth(0.32, 0.70, progress);
    const mist = smooth(0.11, 0.30, progress) * (1 - smooth(0.38, 0.70, progress));
    const destination = surfaceZ - 0.13;
    camera.position.set(0, EYE_HEIGHT, THREE.MathUtils.lerp(START_Z, destination, walkFraction(progress)));
    camera.lookAt(0, EYE_HEIGHT * smooth(0.22, 0.72, progress), -4.7 + (camera.position.z - START_Z));
    scene.fog.color.copy(OPENING_MIST).lerp(GROVE_AIR, clearing);
    scene.fog.near = THREE.MathUtils.lerp(17, 3.8, mist) + clearing * 4;
    scene.fog.far = THREE.MathUtils.lerp(45, 24, mist) + clearing * 13;
    grove?.update(smooth(0.12, 0.43, progress), smooth(0.21, 0.49, progress));

    if (target) target.visible = progress > 0.095;
    const dye = smooth(0.89, 0.949, progress);
    detailAmount.value = smooth(0.78, 0.915, progress) * (1 - dye) * 0.76;
    macroSkin.color.setRGB(1 - 0.28 * dye, 1 - 0.13 * dye, 1 - 0.03 * dye);
    macroSkin.emissive.set(0x24492d);
    macroSkin.emissiveIntensity = dye * 0.47;
    sky.intensity = 1.58 + clearing * 0.26;
    key.intensity = 2.4 + clearing * 0.55 - dye * 1.40;
    rim.intensity = 1.48 + clearing * 0.53 - dye * 0.80;

    const aperture = smooth(0.69, 0.87, progress) * (1 - smooth(0.93, 0.95, progress));
    if (aperture > 0.001 && !focusPrepared) {
      focusPrepared = true;
      focusing = makeFocusPass(renderer, camera);
    }
    if (aperture > 0.001 && focusing) focusing.render(scene, aperture, camera.position.z - surfaceZ);
    else renderer.render(scene, camera);

    return !shaderFailed;
  }

  // Builds the walk and draws its later looks once, while the page is idle, so
  // the first scroll never waits for shaders. Nothing of it is shown: the frame
  // that belongs on screen is drawn last, in the same task.
  async function warm(now) {
    prepareWalk();
    target.visible = true;
    await renderer.compileAsync?.(scene, camera);
    // 0.14: the grove part faded in, which takes shaders of its own.
    for (const progress of [0.14, 0.5, 0.85]) {
      await new Promise(done => (window.requestIdleCallback ?? setTimeout)(done));
      if (disposed) return;
      render(progress);
      render(now());
    }
  }

  let disposed = false;
  function dispose() {
    disposed = true;
    if (grove) {
      scene.remove(grove.group);
      grove.dispose();
    }
    focusing?.dispose();
    scene.traverse(disposeGeometry);
    macroSkin.dispose();
    detailTexture.dispose();
    heroNode.dispose();
    renderer.dispose();
  }

  // How light the drawn frame is along a line (CSS pixels, from the canvas's
  // top left), laid over the page's off-white as the page shows it: 0 dark,
  // 1 light. Call it straight after render(), while the frame is still there.
  let probe = new Uint8Array(0);
  function lightness(x, y, width) {
    const gl = renderer.getContext();
    const ratio = renderer.getPixelRatio();
    const px = Math.max(0, Math.round(x * ratio));
    const py = Math.round(gl.drawingBufferHeight - y * ratio);
    const count = Math.max(1, Math.min(gl.drawingBufferWidth - px, Math.round(width * ratio)));
    if (py < 0 || py >= gl.drawingBufferHeight || count < 1) return 1;
    if (probe.length < count * 4) probe = new Uint8Array(count * 4);
    gl.readPixels(px, py, count, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe);
    let sum = 0;
    for (let i = 0; i < count; i += 1) {
      const k = i * 4;
      const rest = 1 - probe[k + 3] / 255; // premultiplied: the off-white shows through the rest
      const r = probe[k] + 247 * rest;
      const g = probe[k + 1] + 247 * rest;
      const b = probe[k + 2] + 242 * rest;
      sum += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    }
    return sum / count;
  }

  return { resize, render, lightness, prepareWalk, warm, dispose };
}
