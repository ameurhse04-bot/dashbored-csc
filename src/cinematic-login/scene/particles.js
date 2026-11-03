import * as THREE from 'three';
import { rng } from './materials.js';

/**
 * Two GPU point systems:
 *  - dust: thousands of motes drifting through the light beams
 *  - sparks: CPU-simulated pool for bursts (letter impacts) and rising embers
 */
export function createParticles(scene, quality) {
  const r = rng(99);
  const levels = { dust: 0, embers: 0 };

  // ---------- Dust ----------
  const DUST = quality.particles;
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (r() - 0.5) * 90;
    dustPos[i * 3 + 1] = r() * 22;
    dustPos[i * 3 + 2] = -40 + r() * 100;
    dustSeed[i] = r();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: 0 }, uScale: { value: 1 },
      uColor: { value: new THREE.Color(0xbfd6ff) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uScale, uOpacity; attribute float aSeed; varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * (0.15 + aSeed * 0.35), 22.0);
        p.x += sin(uTime * 0.13 + aSeed * 31.0) * 1.6;
        p.z += cos(uTime * 0.11 + aSeed * 17.0) * 1.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        gl_PointSize = clamp(uScale * (0.6 + aSeed * 1.4) * (70.0 / max(dist, 0.5)), 0.0, 24.0);
        vAlpha = uOpacity * smoothstep(0.0, 2.0, p.y) * (1.0 - smoothstep(18.0, 22.0, p.y)) * exp(-dist * 0.018)
          * (0.4 + 0.6 * sin(uTime * (0.6 + aSeed) + aSeed * 50.0) * 0.5 + 0.3);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(uColor * a * a * vAlpha, 1.0);
      }
    `,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  // ---------- Sparks / embers ----------
  const N = 900;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const maxLife = new Float32Array(N).fill(1);
  const size = new Float32Array(N);
  const grav = new Float32Array(N);
  const lifeAttr = new Float32Array(N);
  let cursor = 0;

  const sparkGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const lAttr = new THREE.BufferAttribute(lifeAttr, 1).setUsage(THREE.DynamicDrawUsage);
  sparkGeo.setAttribute('position', posAttr);
  sparkGeo.setAttribute('aLife', lAttr);
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aLife; attribute float aSize; uniform float uScale; varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aLife <= 0.0 ? 0.0 : clamp(uScale * aSize * (60.0 / max(-mv.z, 0.5)) * (0.4 + 0.6 * aLife), 0.0, 32.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLife;
      void main() {
        if (vLife <= 0.0) discard;
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        vec3 hot = vec3(1.0, 0.92, 0.75);
        vec3 warm = vec3(1.0, 0.45, 0.08);
        vec3 cool = vec3(0.6, 0.12, 0.02);
        float l = vLife;
        vec3 c = mix(cool, warm, smoothstep(0.0, 0.5, l));
        c = mix(c, hot, smoothstep(0.6, 1.0, l));
        gl_FragColor = vec4(c * a * a * (0.6 + 2.4 * l * l), 1.0);
      }
    `,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);

  function spawn(x, y, z, vx, vy, vz, lifeS, s, g) {
    const i = cursor;
    cursor = (cursor + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    life[i] = lifeS; maxLife[i] = lifeS; size[i] = s; grav[i] = g;
  }

  /** Radial spark burst (e.g. when a syllable slams into place). */
  function burst(origin, count = 80, { speed = 9, spreadX = 1.6, spreadY = 1.0 } = {}) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.3) * Math.PI * 0.8;
      const sp = speed * (0.3 + Math.random() * 0.9);
      spawn(
        origin.x + (Math.random() - 0.5) * spreadX, origin.y + (Math.random() - 0.5) * spreadY, origin.z + 0.4,
        Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + 2, Math.sin(a) * Math.cos(e) * sp * 0.6 + 2.5,
        0.6 + Math.random() * 1.1, 0.9 + Math.random() * 1.6, 1,
      );
    }
  }

  let emberAcc = 0;
  const emberArea = { x: 0, y: 3, z: 0, w: 18 };

  return {
    levels,
    burst,
    setEmberArea(x, y, z, w) { Object.assign(emberArea, { x, y, z, w }); },
    update(time, dt, pixelScale) {
      dustMat.uniforms.uTime.value = time;
      dustMat.uniforms.uOpacity.value = levels.dust;
      dustMat.uniforms.uScale.value = pixelScale;
      sparkMat.uniforms.uScale.value = pixelScale;

      emberAcc += dt * 14 * levels.embers;
      while (emberAcc > 1) {
        emberAcc -= 1;
        spawn(
          emberArea.x + (Math.random() - 0.5) * emberArea.w, emberArea.y + Math.random() * 1.5, emberArea.z + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.4,
          3 + Math.random() * 3, 0.6 + Math.random() * 0.9, -0.08,
        );
      }

      const drag = Math.exp(-1.4 * dt);
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { lifeAttr[i] = 0; continue; }
        life[i] -= dt;
        const j = i * 3;
        vel[j] *= drag; vel[j + 1] = vel[j + 1] * drag - 9.8 * grav[i] * dt; vel[j + 2] *= drag;
        if (grav[i] < 0) vel[j] += Math.sin(time * 1.3 + i) * 0.4 * dt;
        pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
        if (pos[j + 1] < 0.05) { pos[j + 1] = 0.05; vel[j + 1] *= -0.3; }
        lifeAttr[i] = Math.max(0, life[i] / maxLife[i]);
      }
      posAttr.needsUpdate = true;
      lAttr.needsUpdate = true;
      sparkGeo.attributes.aSize.needsUpdate = true;
    },
    dispose() {
      dustGeo.dispose(); dustMat.dispose(); sparkGeo.dispose(); sparkMat.dispose();
      scene.remove(dust, sparks);
    },
  };
}
