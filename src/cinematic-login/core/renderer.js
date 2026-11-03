import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PALETTE } from '../config.js';

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/** Scrubs NaN/Inf and clamps HDR values before bloom (prevents black-frame flashes on some GPUs). */
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null }, uMax: { value: 32.0 } },
  vertexShader: FULLSCREEN_VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uMax; varying vec2 vUv;
    bool bad(float x) { return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u; }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (bad(c.r) || bad(c.g) || bad(c.b)) c.rgb = vec3(0.0);
      gl_FragColor = vec4(clamp(c.rgb, vec3(0.0), vec3(uMax)), 1.0);
    }
  `,
};

/** Final cinematic grade: vignette, cool shadows, film grain. Runs after tone mapping. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.55 },
    uGrain: { value: 0.035 },
    uFade: { value: 0 },
  },
  vertexShader: FULLSCREEN_VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uFade; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - 0.5) * vec2(1.0, 0.82);
      float v = smoothstep(0.78, 0.18, length(d));
      c.rgb *= mix(1.0 - uVignette, 1.0, v);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(c.rgb, c.rgb * vec3(0.9, 0.98, 1.08), (1.0 - smoothstep(0.0, 0.45, l)) * 0.6);
      float g = hash(vUv * vec2(1931.0, 1087.0) + fract(uTime * 7.0) * 61.0) - 0.5;
      c.rgb += g * uGrain * (1.0 - l * 0.6);
      c.rgb = mix(c.rgb, vec3(0.0), uFade);
      gl_FragColor = vec4(c.rgb, 1.0);
    }
  `,
};

/**
 * Creates renderer, scene, camera, environment map and post-processing chain.
 * @param {HTMLElement} host element that receives the canvas
 * @param {{ pixelRatio:number, bloom:boolean, shadows:boolean }} quality
 */
export function createRenderer(host, quality) {
  const renderer = new THREE.WebGLRenderer({ antialias: quality.pixelRatio <= 1.25, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(PALETTE.night, 1);
  renderer.domElement.className = 'scl-canvas';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(PALETTE.fog, 0.012);
  scene.background = new THREE.Color(PALETTE.night);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 1400);
  camera.position.set(-20, 2.2, 58);

  // Local image-based lighting (no CDN fetch): neutral studio room → reflections on metal.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envMap;
  scene.environmentIntensity = 0;

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(quality.pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(SanitizeShader));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.65, 0.82);
  bloom.enabled = quality.bloom;
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  /** Exposure proxy so GSAP can tween it. */
  const exposure = {
    get value() { return renderer.toneMappingExposure; },
    set value(v) { renderer.toneMappingExposure = v; },
  };

  const viewShift = { x: 0, y: 0 };
  let width = 1;
  let height = 1;

  function resize() {
    const rect = host.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    applyShift();
  }

  function applyShift() {
    if (Math.abs(viewShift.x) < 1e-4 && Math.abs(viewShift.y) < 1e-4) camera.clearViewOffset();
    else camera.setViewOffset(width, height, viewShift.x * width, viewShift.y * height, width, height);
    camera.updateProjectionMatrix();
  }

  /** Shift the projected image (fractions of the viewport) without changing perspective. */
  function setShift(x, y) {
    if (x === viewShift.x && y === viewShift.y) return;
    viewShift.x = x;
    viewShift.y = y;
    applyShift();
  }

  function render(time) {
    grade.uniforms.uTime.value = time;
    composer.render();
  }

  function dispose() {
    composer.dispose?.();
    envMap.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    renderer, scene, camera, composer, bloom, grade, envMap, exposure,
    get size() { return { width, height }; },
    resize, setShift, render, dispose,
  };
}
