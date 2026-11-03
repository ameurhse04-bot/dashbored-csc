import * as THREE from 'three';
import { gsap } from 'gsap';

const COLORS = { blue: new THREE.Color(0x4f9dff), orange: new THREE.Color(0xff7a22) };

/**
 * Industrial energy layer: product pulses running inside pipes, assembly
 * shockwaves, the orange brand accent line, the burning flare and the ground glow.
 */
export function createEnergy(scene, { paths, flareTop, wordmark }) {
  const group = new THREE.Group();
  group.name = 'energy';
  const levels = { pipes: 0, accent: 0, glow: 0 };
  const disposables = [];

  // ---------- Pipe pulses ----------
  const pipeMats = [];
  paths.forEach((p, i) => {
    const len = p.curve.getLength();
    const geo = new THREE.TubeGeometry(p.curve, Math.max(16, Math.round(len * 1.5)), p.radius, 10, false);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uLen: { value: len }, uOffset: { value: i * 7.3 },
        uSpeed: { value: 9 + (i % 3) * 3 }, uSpacing: { value: 26 + (i % 4) * 6 },
        uColor: { value: COLORS[p.color] }, uIntensity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying float vDist;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uLen, uOffset, uSpeed, uSpacing, uIntensity; uniform vec3 uColor;
        varying vec2 vUv; varying float vDist;
        void main() {
          float x = vUv.x * uLen;
          float s = fract((x - uTime * uSpeed + uOffset) / uSpacing);
          float tail = smoothstep(0.7, 0.995, s) * (1.0 - smoothstep(0.995, 1.0, s));
          tail *= tail;
          float ends = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
          float a = (tail * 1.6 + 0.04) * ends * uIntensity * exp(-vDist * 0.012);
          gl_FragColor = vec4(uColor * a, 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 4;
    group.add(mesh);
    pipeMats.push(mat);
    disposables.push(geo, mat);
  });

  // ---------- Ring shockwaves ----------
  function ringMaterial(color) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uWidth: { value: 0.04 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uOpacity, uWidth; varying vec2 vUv;
        void main() {
          float r = length(vUv * 2.0 - 1.0);
          float q = (r - 0.92) / uWidth;
          float ring = exp(-q * q);
          float inner = smoothstep(0.92, 0.0, r) * 0.08;
          float a = (ring + inner) * uOpacity * step(r, 1.0);
          gl_FragColor = vec4(uColor * a, 1.0);
        }
      `,
    });
  }
  const planeGeo = new THREE.PlaneGeometry(2, 2);
  disposables.push(planeGeo);
  const ringV = new THREE.Mesh(planeGeo, ringMaterial(0xffb070));
  ringV.position.set(0, wordmark.group.position.y, -0.3);
  ringV.scale.setScalar(0.01);
  const ringG = new THREE.Mesh(planeGeo, ringMaterial(0x6fb0ff));
  ringG.rotation.x = -Math.PI / 2;
  ringG.position.set(0, 0.06, 0);
  ringG.scale.setScalar(0.01);
  group.add(ringV, ringG);
  disposables.push(ringV.material, ringG.material);

  function shock() {
    [[ringV, 26, 2.0], [ringG, 70, 2.8]].forEach(([m, size, dur]) => {
      gsap.killTweensOf([m.scale, m.material.uniforms.uOpacity]);
      m.scale.setScalar(0.5);
      m.material.uniforms.uOpacity.value = 1.6;
      gsap.to(m.scale, { x: size, y: size, z: size, duration: dur, ease: 'expo.out' });
      gsap.to(m.material.uniforms.uOpacity, { value: 0, duration: dur, ease: 'power2.out' });
    });
  }

  // ---------- Accent line under the wordmark ----------
  const accentMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(0xff7a22) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uTime; uniform vec3 uColor; varying vec2 vUv;
      void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        float y = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-y * y * 60.0) * (1.0 - x * x);
        float halo = exp(-y * y * 4.0) * (1.0 - x) * 0.18;
        float gx = (vUv.x - fract(uTime * 0.12)) * 9.0;
        float glint = exp(-gx * gx) * exp(-y * y * 30.0);
        vec3 c = uColor * (core * 2.2 + halo) + vec3(1.0, 0.85, 0.7) * glint * 1.8;
        gl_FragColor = vec4(c * uOpacity, 1.0);
      }
    `,
  });
  const accent = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), accentMat);
  accent.position.set(0, wordmark.bottomY - 0.42, 0.2);
  accent.scale.set(0.001, 0.5, 1);
  const accentScale = { value: 0 };
  group.add(accent);
  disposables.push(accent.geometry, accentMat);

  // ---------- Ground glow ----------
  const glowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; varying vec2 vUv;
      void main() {
        vec2 d = (vUv - 0.5) * vec2(1.0, 2.2);
        float a = exp(-dot(d, d) * 9.0) * uOpacity;
        gl_FragColor = vec4(vec3(1.0, 0.42, 0.12) * a * 0.5, 1.0);
      }
    `,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, 0.04, 2);
  group.add(glow);
  disposables.push(glow.geometry, glowMat);

  // ---------- Flare flame ----------
  const flameMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uLevel: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLevel; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main() {
        vec2 uv = vUv;
        float n = fbm(vec2(uv.x * 3.0, uv.y * 2.2 - uTime * 1.6));
        float n2 = fbm(vec2(uv.x * 6.0 + 3.0, uv.y * 4.0 - uTime * 2.6));
        float w = mix(0.36, 0.04, pow(uv.y, 0.8)) * (0.7 + n * 0.7);
        float x = abs(uv.x - 0.5 + (n2 - 0.5) * 0.18 * uv.y);
        float shape = smoothstep(w, w * 0.2, x) * smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.45, uv.y + n * 0.25);
        float core = smoothstep(w * 0.45, 0.0, x) * smoothstep(0.65, 0.05, uv.y);
        vec3 col = mix(vec3(0.9, 0.18, 0.02), vec3(1.0, 0.55, 0.12), shape);
        col = mix(col, vec3(1.0, 0.92, 0.7), core);
        float a = shape * (0.5 + n2 * 0.8) * uLevel;
        gl_FragColor = vec4(col * a * 3.2, 1.0);
      }
    `,
  });
  const flameGeo = new THREE.PlaneGeometry(9, 22);
  flameGeo.translate(0, 10.5, 0);
  const flame = new THREE.Group();
  flame.position.copy(flareTop);
  const f1 = new THREE.Mesh(flameGeo, flameMat);
  const f2 = new THREE.Mesh(flameGeo, flameMat);
  f2.rotation.y = Math.PI / 2;
  f2.scale.set(0.8, 0.92, 1);
  flame.add(f1, f2);
  const flameHalo = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), glowMat.clone());
  flameHalo.material.uniforms.uOpacity.value = 0.9;
  flameHalo.position.set(0, 9, 0);
  flame.add(flameHalo);
  group.add(flame);
  disposables.push(flameGeo, flameMat, flameHalo.geometry, flameHalo.material);

  scene.add(group);

  return {
    group,
    levels,
    accentScale,
    shock,
    update(time, camera) {
      pipeMats.forEach((m) => { m.uniforms.uTime.value = time; m.uniforms.uIntensity.value = levels.pipes; });
      accentMat.uniforms.uTime.value = time;
      accentMat.uniforms.uOpacity.value = levels.accent;
      const w = Math.max(0.001, wordmark.width * 1.08 * accentScale.value);
      accent.scale.set(w, 0.5, 1);
      glowMat.uniforms.uOpacity.value = levels.glow;
      flameMat.uniforms.uTime.value = time;
      flame.rotation.y = Math.atan2(camera.position.x - flame.position.x, camera.position.z - flame.position.z);
      flameHalo.lookAt(camera.position);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      scene.remove(group);
    },
  };
}
