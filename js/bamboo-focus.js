import * as THREE from 'three';

export function makeFocusPass(renderer, camera) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null;

  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: depth });
  const size = new THREE.Vector2();
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      sceneColor: { value: target.texture },
      sceneDepth: { value: depth },
      texel: { value: new THREE.Vector2() },
      clip: { value: new THREE.Vector2(camera.near, camera.far) },
      focusDistance: { value: 1 },
      focusStrength: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D sceneColor, sceneDepth;
      uniform vec2 clip, texel;
      uniform float focusDistance, focusStrength;
      varying vec2 vUv;
      void main() {
        vec4 center = texture2D(sceneColor, vUv);
        float depth = texture2D(sceneDepth, vUv).x;
        float distance = clip.x * clip.y / (clip.y - depth * (clip.y - clip.x));
        float softness = smoothstep(0.8, 7.5, abs(distance - focusDistance));
        vec2 radius = texel * softness * focusStrength * 8.0;
        vec4 total = vec4(center.rgb * center.a, center.a) * 2.0;
        for (int i = 0; i < 8; ++i) {
          float angle = float(i) * 0.785398;
          vec4 sampleColor = texture2D(sceneColor, vUv + radius * vec2(cos(angle), sin(angle)));
          total += vec4(sampleColor.rgb * sampleColor.a, sampleColor.a);
        }
        gl_FragColor = vec4(total.rgb / max(0.0001, total.a), total.a / 10.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  plane.frustumCulled = false;
  const finish = new THREE.Scene();
  finish.add(plane);
  const screen = new THREE.Camera();

  function render(scene, strength, distance) {
    renderer.getDrawingBufferSize(size);
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
    material.uniforms.texel.value.set(1 / size.x, 1 / size.y);
    material.uniforms.focusDistance.value = Math.max(0.025, distance);
    material.uniforms.focusStrength.value = strength;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(finish, screen);
  }

  function dispose() {
    target.dispose();
    plane.geometry.dispose();
    material.dispose();
  }

  return { render, dispose };
}
