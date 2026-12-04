/**
 * SONATRACH CSC — Cinematic 3D Login Layer
 * ----------------------------------------
 * Framework-free module (Three.js + GSAP). It renders a visual layer only:
 * it never authenticates, stores passwords or touches sessions. Credentials
 * are handed to the host application's own `onSubmit` function, or the host's
 * existing <form> is adopted as-is (see README).
 *
 *   import { createCinematicLogin } from './cinematic-login/index.js';
 *   const login = createCinematicLogin(document.getElementById('login'), {
 *     onSubmit: (creds) => existingAuth.login(creds.username, creds.password),
 *     onSuccess: () => (window.location.href = '/dashboard'),
 *   });
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { DEFAULTS, DEFAULT_LABELS } from './config.js';
import { createRenderer } from './core/renderer.js';
import { createMaterials } from './scene/materials.js';
import { createSky } from './scene/sky.js';
import { createRefinery } from './scene/refinery.js';
import { createLighting } from './scene/lighting.js';
import { createWordmark, WORD_Y } from './scene/wordmark.js';
import { createParticles } from './scene/particles.js';
import { createEnergy } from './scene/energy.js';
import { buildIntroTimeline } from './timeline.js';
import { SoundEngine } from './audio.js';
import { createUI } from './ui.js';

export { DEFAULTS, DEFAULT_LABELS };

function resolveQuality(q) {
  const dpr = window.devicePixelRatio || 1;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const small = Math.min(window.screen?.width || 1920, window.screen?.height || 1080) < 600;
  const low = q === 'low' || (q === 'auto' && coarse && (small || cores <= 4));
  return low
    ? { pixelRatio: Math.min(dpr, 1.25), bloom: true, shadows: false, volumetrics: true, particles: 700, low: true }
    : { pixelRatio: Math.min(dpr, 1.75), bloom: true, shadows: true, volumetrics: true, particles: 1500, low: false };
}

const storage = {
  get(k) { try { return window.sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { window.sessionStorage.setItem(k, v); } catch { /* private mode */ } },
};

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/**
 * @param {HTMLElement} container element that will host the full-screen layer
 * @param {Partial<typeof DEFAULTS>} userOptions
 */
export function createCinematicLogin(container, userOptions = {}) {
  if (!container) throw new Error('[cinematic-login] container element is required');
  const opts = {
    ...DEFAULTS,
    ...userOptions,
    fieldNames: { ...DEFAULTS.fieldNames, ...(userOptions.fieldNames || {}) },
    labels: { ...DEFAULT_LABELS, ...(userOptions.labels || {}) },
  };
  const L = opts.labels;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const quality = resolveQuality(opts.quality);

  const ui = createUI(container, opts);
  const core = createRenderer(ui.el.stage, quality);
  core.exposure.value = 0.6;
  const materials = createMaterials(core.renderer);
  const sky = createSky();
  core.scene.add(sky.mesh);
  const refinery = createRefinery(materials);
  core.scene.add(refinery.group);
  const lights = createLighting(core.scene, materials, quality);
  lights.setFlarePosition(refinery.flareTop);
  const particles = createParticles(core.scene, quality);
  const audio = new SoundEngine(opts.volume);

  /** Values the timeline animates; the frame loop turns them into a camera. */
  const state = { camT: 0, heroBlend: 0, push: 1.16, loginBlend: 0, exitBlend: 0 };
  const framing = { heroDist: 24, loginDist: 28, shiftX: 0, shiftY: 0 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  const camPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-19, 2.2, 60), new THREE.Vector3(-17, 3.0, 42), new THREE.Vector3(-12, 4.6, 28),
    new THREE.Vector3(-5, 6.4, 25), new THREE.Vector3(0, 6.2, 26),
  ], false, 'centripetal');
  const camLook = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-24, 4.5, 12), new THREE.Vector3(-18, 6, -6), new THREE.Vector3(-7, 8, -22),
    new THREE.Vector3(0, 6.5, -8), new THREE.Vector3(0, WORD_Y, 0),
  ], false, 'centripetal');

  let wordmark = null;
  let energy = null;
  let tl = null;
  let exitTl = null;
  let destroyed = false;
  let phase = 'loading';
  let busy = false;
  let readyFlag = false;
  const clock = new THREE.Clock();
  let time = 0;

  const vPos = new THREE.Vector3(), vTgt = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
  const heroPos = new THREE.Vector3(), heroTgt = new THREE.Vector3(), loginPos = new THREE.Vector3(), loginTgt = new THREE.Vector3();
  const anchor = new THREE.Vector3();

  function computeFraming() {
    if (!wordmark) return;
    const { width: w, height: h } = core.size;
    const aspect = w / h;
    const tanH = Math.tan(THREE.MathUtils.degToRad(core.camera.fov / 2));
    const wordW = wordmark.width * 1.1;
    framing.heroDist = clamp(wordW / (2 * tanH * aspect * 0.7), 18, 90);
    const card = ui.el.card.getBoundingClientRect();
    const host = ui.el.root.getBoundingClientRect();
    const wide = w >= 900 && aspect > 1.05;
    if (wide) {
      const leftW = Math.max(200, card.left - host.left - 24);
      const frac = clamp(leftW / w, 0.3, 1) * 0.82;
      framing.loginDist = clamp(wordW / (2 * tanH * aspect * frac), 18, 110);
      framing.shiftX = (w / 2 - leftW / 2) / w;
      framing.shiftY = 0.05;
    } else {
      framing.loginDist = clamp(wordW / (2 * tanH * aspect * 0.84), 18, 160);
      framing.shiftX = 0;
      const top = card.top - host.top;
      const targetY = Math.max(64, top * 0.3);
      framing.shiftY = (h / 2 - targetY) / h;
    }
  }

  function resize() {
    core.resize();
    computeFraming();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(ui.el.root);
  resize();

  function onPointer(e) {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }
  window.addEventListener('pointermove', onPointer, { passive: true });

  // ---------------- Frame loop ----------------
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt;
    const k = 1 - Math.exp(-3 * dt);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;

    // Camera: intro path → hero framing → login framing → exit push
    const t = clamp(state.camT, 0, 1);
    camPath.getPointAt(t, vA);
    camLook.getPointAt(t, vB);
    heroPos.set(0, WORD_Y + 0.5, framing.heroDist * state.push);
    heroTgt.set(0, WORD_Y - 0.05, 0);
    loginPos.set(0, WORD_Y + 1.8, framing.loginDist);
    loginTgt.set(0, WORD_Y, 0);
    vPos.lerpVectors(vA, heroPos, state.heroBlend).lerp(loginPos, state.loginBlend);
    vTgt.lerpVectors(vB, heroTgt, state.heroBlend).lerp(loginTgt, state.loginBlend);
    const idle = state.heroBlend * (reducedMotion ? 0 : 1);
    vPos.x += (Math.sin(time * 0.17) * 0.7 + pointer.x * 1.4) * idle;
    vPos.y += (Math.sin(time * 0.13) * 0.25 - pointer.y * 0.6) * idle;
    if (state.exitBlend > 0) {
      vA.set(0, WORD_Y, 2.2);
      vPos.lerp(vA, state.exitBlend);
    }
    core.camera.position.copy(vPos);
    core.camera.lookAt(vTgt);
    core.setShift(framing.shiftX * state.loginBlend, framing.shiftY * state.loginBlend);

    refinery.update(time);
    sky.update(time);
    lights.update(time);
    particles.update(time, dt, quality.pixelRatio);
    if (wordmark) {
      wordmark.float.amount = reducedMotion ? 0 : 1;
      wordmark.update(time, pointer);
      energy.update(time, core.camera);
      anchor.set(0, wordmark.bottomY - 0.85, 0);
      core.camera.updateMatrixWorld();
      anchor.project(core.camera);
      const { width: w, height: h } = core.size;
      ui.setAnchor((anchor.x + 1) * 0.5 * w, (1 - anchor.y) * 0.5 * h);
    }
    core.render(time);

    if (!readyFlag && wordmark) {
      readyFlag = true;
      ui.el.root.setAttribute('data-scene-ready', 'true');
      container.setAttribute('data-scene-ready', 'true');
    }
  }
  core.renderer.setAnimationLoop(frame);

  // ---------------- Flow control ----------------
  function setPhase(p) { phase = p; ui.setPhase(p); }

  function onLoginShown() {
    setPhase('login');
    ui.focusFirst();
    opts.onIntroComplete?.(api);
  }

  async function enableSound() {
    const ok = await audio.unlock();
    if (!ok) return;
    audio.setEnabled(true);
    audio.startAmbience();
    audio.powerUp(1);
    if (phase === 'login') audio.duck(0.22, 1);
    ui.setSound(true);
  }

  async function begin(withSound) {
    if (!tl || phase !== 'gate') return;
    setPhase('intro');
    gsap.to(ui.el.gate, { autoAlpha: 0, duration: 0.8, ease: 'power2.out' });
    if (withSound && opts.sound) await enableSound();
    if (opts.intro === 'session') storage.set(opts.storageKey, '1');
    tl.play(0);
  }

  function skip() {
    if (!tl || phase === 'login' || phase === 'exit') return;
    if (phase === 'gate') { gsap.to(ui.el.gate, { autoAlpha: 0, duration: 0.4 }); setPhase('intro'); }
    const fade = core.grade.uniforms.uFade;
    gsap.to(fade, {
      value: 1, duration: 0.25, ease: 'power2.in',
      onComplete: () => {
        tl.progress(1, true);
        tl.pause();
        onLoginShown();
        gsap.to(fade, { value: 0, duration: 0.7, ease: 'power2.out' });
      },
    });
  }

  function replay() {
    if (!tl || phase === 'exit') return;
    setPhase('intro');
    audio.duck(0.5, 1.5);
    audio.powerUp(1);
    tl.restart(false, true);
  }

  function jumpToLogin() {
    setPhase('intro');
    gsap.set(ui.el.gate, { autoAlpha: 0 });
    tl.progress(1, true);
    tl.pause();
    onLoginShown();
  }

  /** Plays the "access granted" exit. Resolves when the screen is covered. */
  function success() {
    return new Promise((resolve) => {
      setPhase('exit');
      audio.success();
      exitTl?.kill();
      exitTl = gsap.timeline({ onComplete: resolve });
      exitTl.to(ui.el.card, { autoAlpha: 0, y: -24, scale: 0.98, duration: 0.6, ease: 'power2.in' }, 0);
      exitTl.to(ui.el.brand, { autoAlpha: 0, duration: 0.5 }, 0);
      exitTl.to(ui.el.controls, { autoAlpha: 0, duration: 0.4 }, 0);
      exitTl.to(state, { exitBlend: 1, duration: 1.7, ease: 'power3.in' }, 0.15);
      exitTl.to(core.bloom, { strength: 1.6, duration: 1.3, ease: 'power2.in' }, 0.5);
      exitTl.to(ui.el.flash, { autoAlpha: 1, duration: 0.55, ease: 'power2.in' }, 1.3);
    });
  }

  /** Undo the exit transition (e.g. when the host wants to show the form again). */
  function reset() {
    if (!exitTl) return Promise.resolve();
    return new Promise((resolve) => {
      exitTl.eventCallback('onReverseComplete', () => { setPhase('login'); resolve(); });
      exitTl.timeScale(1.6).reverse();
    });
  }

  // ---------------- Form handling (built-in form only) ----------------
  function shake() {
    gsap.fromTo(ui.el.card, { x: 0 }, { keyframes: { x: [0, -10, 9, -6, 4, 0] }, duration: 0.45, ease: 'power2.out', clearProps: 'x' });
  }

  async function onFormSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const creds = ui.getCredentials();
    if (!creds.username || !creds.password) {
      ui.setStatus('error', L.missing);
      shake();
      audio.error();
      return;
    }
    if (typeof opts.onSubmit !== 'function') {
      ui.setStatus('error', 'onSubmit is not configured');
      return;
    }
    busy = true;
    ui.setBusy(true);
    ui.setStatus('', '');
    audio.tick();
    let ok = false;
    let result;
    try {
      result = await opts.onSubmit(creds, api);
      ok = !(result === false || (result && typeof result === 'object' && result.ok === false));
      if (!ok) throw new Error(result?.message || L.error);
    } catch (err) {
      ui.setStatus('error', err?.message || L.error);
      shake();
      audio.error();
    }
    busy = false;
    ui.setBusy(false);
    if (ok) {
      ui.setStatus('success', L.success);
      // Never strand a verified user on the transition frame if a busy GPU
      // delays GSAP's completion callback.
      await Promise.race([
        success(),
        new Promise((resolve) => window.setTimeout(resolve, 2400)),
      ]);
      opts.onSuccess?.(result, api);
    }
  }
  ui.el.form?.addEventListener('submit', onFormSubmit);

  // ---------------- Controls ----------------
  const onSound = async () => {
    if (audio.enabled) { audio.setEnabled(false); ui.setSound(false); }
    else await enableSound();
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && (phase === 'intro' || phase === 'gate')) skip();
  };
  const hover = (e) => { if (e.target.closest?.('button, a, .scl-submit')) audio.tick(); };
  ui.el.sound.addEventListener('click', onSound);
  ui.el.skip.addEventListener('click', skip);
  ui.el.replay.addEventListener('click', replay);
  ui.el.gateEnter.addEventListener('click', () => begin(true));
  ui.el.gateMuted.addEventListener('click', () => begin(false));
  ui.el.gateSkip.addEventListener('click', skip);
  window.addEventListener('keydown', onKey);
  ui.el.controls.addEventListener('pointerenter', hover, true);

  // ---------------- Async assets ----------------
  const ready = createWordmark({ fontUrl: opts.fontUrl, envMap: core.envMap, brushed: materials.brushed })
    .then((wm) => {
      if (destroyed) { wm.dispose(); return api; }
      wordmark = wm;
      core.scene.add(wm.group);
      energy = createEnergy(core.scene, { paths: refinery.energyPaths, flareTop: refinery.flareTop, wordmark: wm });
      particles.setEmberArea(0, 0.5, 1, wm.width * 1.2);
      computeFraming();
      tl = buildIntroTimeline({ state, core, lights, wordmark: wm, energy, particles, sky, audio, ui, onLoginShown });

      const seen = opts.intro === 'session' && storage.get(opts.storageKey) === '1';
      if (reducedMotion || opts.intro === 'never' || seen) {
        jumpToLogin();
      } else if (opts.gate) {
        ui.setGateReady();
        setPhase('gate');
        ui.el.gateEnter.focus({ preventScroll: true });
      } else {
        gsap.set(ui.el.gate, { autoAlpha: 0 });
        setPhase('gate');
        begin(false);
      }
      opts.onReady?.(api);
      return api;
    })
    .catch((err) => {
      console.error('[cinematic-login] failed to load assets', err);
      ui.el.gate.style.display = 'none';
      if (tl) jumpToLogin();
      else gsap.set([ui.el.card, ...ui.el.cardItems], { autoAlpha: 1 });
      setPhase('login');
      return api;
    });

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    core.renderer.setAnimationLoop(null);
    tl?.kill();
    exitTl?.kill();
    ro.disconnect();
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('keydown', onKey);
    ui.el.form?.removeEventListener('submit', onFormSubmit);
    energy?.dispose();
    wordmark?.dispose();
    particles.dispose();
    lights.dispose();
    refinery.dispose();
    sky.dispose();
    materials.dispose();
    core.dispose();
    audio.dispose();
    ui.dispose();
    container.removeAttribute('data-scene-ready');
  }

  const api = {
    ready,
    skip,
    replay,
    success,
    reset,
    destroy,
    enableSound,
    disableSound() { audio.setEnabled(false); ui.setSound(false); },
    setStatus: (type, message) => ui.setStatus(type, message),
    get phase() { return phase; },
    get timeline() { return tl; },
    elements: ui.el,
  };
  return api;
}

export default createCinematicLogin;
