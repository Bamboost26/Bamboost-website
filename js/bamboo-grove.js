import * as THREE from 'three';
import {
  backCulmMaterials, branchMaterial, culmMaterials, internodeGeometry, LEAF_GEO,
  leafMaterials, makeCanvas, nodeGeometry, toTexture,
} from './bamboo-kit.js';

const FLOOR_Y = -4.4;
const FLOOR_Z = -43;
const FLOOR_WIDTH = 100;
const FLOOR_LENGTH = 87;

function seeded(seed) {
  return () => {
    seed = seed * 48271 % 2147483647;
    return seed / 2147483647;
  };
}

function makeFloor(specimens, target) {
  const [canvas, ctx] = makeCanvas(512, 512);
  const random = seeded(98109);
  ctx.fillStyle = '#655e3c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Wrapped patches keep the soil, moss and fine leaf litter continuous.
  function patch(x, y, width, height, color) {
    ctx.fillStyle = color;
    const crossesX = x + width > canvas.width;
    const crossesY = y + height > canvas.height;
    ctx.fillRect(x, y, width, height);
    if (crossesX) ctx.fillRect(x - canvas.width, y, width, height);
    if (crossesY) ctx.fillRect(x, y - canvas.height, width, height);
    if (crossesX && crossesY) ctx.fillRect(x - canvas.width, y - canvas.height, width, height);
  }
  for (let i = 0; i < 14000; i++) {
    const x = random() * 512;
    const y = random() * 512;
    const size = 0.8 + random() * 5;
    const palette = ['#a2a46b', '#3d482d', '#57432e', '#9b8458', '#555937'];
    ctx.globalAlpha = 0.19 + random() * 0.33;
    patch(x, y, size * (0.7 + random() * 1.9), size * 0.45, palette[i % palette.length]);
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < 1850; i++) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const length = 1.3 + random() * 11;
    const width = length * (0.09 + random() * 0.07);
    const angle = random() * Math.PI * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = ['#a39059', '#82703e', '#635739', '#bcb07a', '#596244'][i % 5];
    ctx.beginPath();
    ctx.moveTo(-length * 0.5, 0);
    ctx.quadraticCurveTo(-length * 0.15, -width, length * 0.5, 0);
    ctx.quadraticCurveTo(0, width * 0.7, -length * 0.5, 0);
    ctx.fill();
    ctx.restore();
  }

  const [lightCanvas, light] = makeCanvas(1024, 1024);
  light.fillStyle = '#bfbdad';
  light.fillRect(0, 0, 1024, 1024);

  function shade(x, z, width, length, angle, tint) {
    light.save();
    light.translate((x / FLOOR_WIDTH + 0.5) * 1024, ((z - FLOOR_Z) / FLOOR_LENGTH + 0.5) * 1024);
    light.rotate(angle);
    light.scale(width * 1024 / FLOOR_WIDTH, length * 1024 / FLOOR_LENGTH);
    const gradient = light.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, tint);
    gradient.addColorStop(1, 'rgb(0 0 0 / 0)');
    light.fillStyle = gradient;
    light.fillRect(-1, -1, 2, 2);
    light.restore();
  }

  for (let i = 0; i < 92; i++) {
    shade((random() - 0.5) * 44, -12 - random() * 71, 0.4 + random() * 3.2,
      0.7 + random() * 5.5, -0.62, 'rgb(255 249 215 / .7)');
  }
  for (const { x, z, radius } of [...specimens, target]) {
    shade(x + 0.85, z + 1.25, radius * 1.35 + 0.2, radius * 3.6 + 2.0, -0.53, 'rgb(29 35 21 / .46)');
    shade(x, z, radius * 2.9 + 0.13, radius * 2.6 + 0.15, 0, 'rgb(22 25 14 / .9)');
  }

  const map = toTexture(canvas, true);
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(17, 15);
  const lighting = toTexture(lightCanvas, true, false);
  const material = new THREE.MeshStandardMaterial({ map, roughness: 1, transparent: true, opacity: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.groveLight = { value: lighting };
    shader.vertexShader = 'varying vec2 vSoil;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvSoil = position.xy;',
    );
    shader.fragmentShader = 'varying vec2 vSoil;\nuniform sampler2D groveLight;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float center = sin(vSoil.y * .14) * .4 + sin(vSoil.y * .38) * .17;
      float edge = smoothstep(0.65, 2.8, abs(vSoil.x + center));
      vec3 dapple = texture2D(groveLight, vSoil / vec2(${FLOOR_WIDTH}.0, ${FLOOR_LENGTH}.0) + .5).rgb;
      diffuseColor.rgb *= mix(vec3(1.08, 1.04, .89), vec3(.66, .83, .61), edge) * dapple;
    `);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_WIDTH, FLOOR_LENGTH), material);
  floor.rotateX(-Math.PI / 2);
  floor.position.set(0, FLOOR_Y, FLOOR_Z);
  return { floor, lighting };
}

export function makeGrove(compact, heroNode, makeSprig, target) {
  const group = new THREE.Group();
  const random = seeded(86231);
  const range = (a, b) => THREE.MathUtils.lerp(a, b, random());
  const specimens = [];

  for (let row = 0; row < 7; row++) {
    const count = row < 3 ? 4 : 5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const z = -24.8 - row * 6.35 - range(-1.4, 2.4) - i * range(0.1, 0.47);
        specimens.push({
          x: side * (2.35 + i * 2.48 + range(-0.34, 1.77) + (row % 3) * 0.32),
          z,
          tilt: range(-0.16, 0.16),
          radius: range(0.15, i === 0 && row < 3 ? 0.49 : 0.61),
          height: range(12.8, 19.5),
          skin: Math.floor(random() * 4),
          crown: range(2.4, 5.4),
          leafy: row < 4 || random() > 0.34,
        });
      }
    }
  }

  const skinMats = [culmMaterials[1], culmMaterials[2], culmMaterials[3], backCulmMaterials[1]].map(mat => mat.clone());
  skinMats[0].color.set(0xb0c895);
  skinMats[1].color.set(0xe7e1bd);
  skinMats[2].color.set(0xc1d9ae);
  skinMats[3].color.set(0xa8c186);
  const collarMat = heroNode.clone();
  const twigMat = branchMaterial.clone();
  const leafyMats = [leafMaterials[0].clone(), leafMaterials[3].clone()];

  const segments = 6;
  const sides = compact ? 10 : 15;
  const skinGeometry = internodeGeometry(1, 0.964, 1, sides, compact ? 3 : 5);
  const collarGeometry = nodeGeometry(1, sides);
  const skins = skinMats.map((mat, skin) => new THREE.InstancedMesh(
    skinGeometry, mat, specimens.filter(spec => spec.skin === skin).length * segments,
  ));
  const collars = new THREE.InstancedMesh(collarGeometry, collarMat, specimens.length * (segments - 1));
  const cursors = skinMats.map(() => 0);
  const staging = new THREE.Object3D();
  const tip = new THREE.Vector3();
  const parent = new THREE.Object3D();
  const local = new THREE.Matrix4();
  let collarIndex = 0;
  let leafIndex = 0;
  const groundLeaves = new THREE.InstancedMesh(LEAF_GEO, leafyMats[0], specimens.length * 8);

  for (const spec of specimens) {
    parent.position.set(spec.x, FLOOR_Y - 0.16, spec.z);
    parent.rotation.z = spec.tilt;
    parent.updateMatrix();
    const step = spec.height / segments;
    for (let i = 0; i < segments; i++) {
      const radius = spec.radius * Math.pow(0.964, i);
      staging.position.set(0, step * i, 0);
      staging.rotation.set(0, range(0, Math.PI * 2), 0);
      staging.scale.set(radius, step, radius);
      staging.updateMatrix();
      skins[spec.skin].setMatrixAt(cursors[spec.skin]++, local.multiplyMatrices(parent.matrix, staging.matrix));
      if (i === segments - 1) continue;
      const rim = radius * 0.95;
      staging.position.y += step;
      staging.scale.set(rim, rim * 0.57, rim);
      staging.updateMatrix();
      collars.setMatrixAt(collarIndex++, local.multiplyMatrices(parent.matrix, staging.matrix));
    }
    if (spec.leafy) {
      const branch = makeSprig({
        direction: random() > 0.55 ? 1 : -1,
        rise: range(-0.1, 0.57),
        size: range(1.14, 2.08),
      }, spec.radius, spec.crown - FLOOR_Y, spec.skin, compact);
      branch.traverse(object => {
        if (object.isInstancedMesh) object.material = leafyMats[spec.skin % 2];
        else if (object.isMesh) object.material = twigMat;
      });
      branch.applyMatrix4(parent.matrix);
      group.add(branch);
    }
    // Low bamboo shoots and leafy ground cover break up the forest floor.
    for (let blade = 0; blade < 8; blade++) {
      const angle = blade * 0.785 + range(-0.38, 0.38);
      const reach = range(0.25, 0.72);
      staging.position.set(spec.x + 0.41 + Math.cos(angle) * 0.14, FLOOR_Y + range(0.02, 0.18), spec.z + 0.46);
      tip.set(Math.cos(angle) * reach, range(0.12, 0.55), Math.sin(angle) * reach).add(staging.position);
      staging.lookAt(tip);
      staging.rotateZ(range(-0.34, 0.34));
      staging.scale.setScalar(range(0.32, 0.62));
      staging.updateMatrix();
      groundLeaves.setMatrixAt(leafIndex++, staging.matrix);
    }
  }

  const { floor, lighting } = makeFloor(specimens, target);
  group.add(...skins, collars, groundLeaves, floor);
  group.visible = false;
  const materials = [...skinMats, collarMat, twigMat, ...leafyMats];

  function update(reveal, land) {
    group.visible = reveal > 0.0001;
    const translucent = reveal < 0.999;
    for (const material of materials) {
      material.opacity = reveal;
      material.transparent = translucent;
      material.depthWrite = !translucent;
    }
    floor.visible = land > 0.0001;
    floor.material.opacity = land;
    floor.material.transparent = land < 0.999;
    floor.material.depthWrite = land >= 0.999;
  }

  function dispose() {
    const geometries = new Set();
    group.traverse(object => {
      if (object.geometry && !object.isInstancedMesh) geometries.add(object.geometry);
      if (object.isInstancedMesh) object.dispose();
    });
    geometries.add(skinGeometry).add(collarGeometry);
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    floor.material.map.dispose();
    lighting.dispose();
    floor.material.dispose();
  }

  return { group, update, dispose };
}
