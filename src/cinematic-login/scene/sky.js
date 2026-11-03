import * as THREE from 'three';

/**
 * Saharan night sky dome: deep navy zenith, warm haze on the horizon from the
 * gas flares, faint twinkling stars. `level` (0..1) is tweened by the intro.
 */
export function createSky() {
  const uniforms = {
    uTime: { value: 0 },
    uLevel: { value: 0 },
    uZenith: { value: new THREE.Color(0x02050b) },
    uMid: { value: new THREE.Color(0x0a1626) },
    uHorizon: { value: new THREE.Color(0x2e1d13) },
    uGlowDir: { value: new THREE.Vector3(0.55, 0, -0.83).normalize() },
    uGlow: { value: new THREE.Color(0x8a3c12) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLevel;
      uniform vec3 uZenith, uMid, uHorizon, uGlowDir, uGlow;
      varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.18, h));
        col = mix(col, uZenith, smoothstep(0.18, 0.75, h));
        float g = max(dot(normalize(vec3(d.x, 0.0, d.z)), uGlowDir), 0.0);
        g = g * g * g * g;
        col += uGlow * g * (1.0 - smoothstep(0.0, 0.25, h)) * 0.55;
        // stars
        vec3 cell = floor(d * 380.0);
        float s = hash(cell);
        float star = step(0.9975, s) * smoothstep(0.05, 0.35, h);
        star *= 0.55 + 0.45 * sin(uTime * (1.0 + s * 3.0) + s * 40.0);
        col += vec3(0.75, 0.82, 1.0) * star * 0.9;
        col *= mix(0.35, 1.0, uLevel);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return {
    mesh,
    levels: uniforms.uLevel,
    update(time) { uniforms.uTime.value = time; },
    dispose() { mesh.geometry.dispose(); material.dispose(); },
  };
}
