import * as THREE from 'three';
import { gsap } from 'gsap';
import { TIMING as T } from './config.js';

const PITCHES = [1.0, 0.89, 0.79, 0.67];

/**
 * Master intro timeline. Every visual value is tweened (so seek/skip/replay
 * always land in a consistent state); sounds and bursts are `call`s, which
 * are suppressed when the timeline is seeked with suppressEvents.
 */
export function buildIntroTimeline(c) {
  const { state, core, lights, wordmark, energy, particles, sky, audio, ui } = c;
  const L = lights.levels;
  const el = ui.el;
  const v = new THREE.Vector3();
  const tl = gsap.timeline({ paused: true });

  // ---------------- Initial state ----------------
  tl.set(state, { camT: 0, heroBlend: 0, push: 1.16, loginBlend: 0 }, 0);
  tl.set(core.exposure, { value: 0.6 }, 0);
  tl.set(L, { hemi: 0, moon: 0, key: 0, rim: 0, sweep: 0, sweepX: -16, windows: 0, flare: 0.35 }, 0);
  tl.set(lights.shaftLevel, { value: 0 }, 0);
  lights.floods.forEach((f) => tl.set(f.level, { value: 0 }, 0));
  tl.set(core.scene.fog, { density: 0.02 }, 0);
  tl.set(sky.levels, { value: 0 }, 0);
  tl.set(particles.levels, { dust: 0, embers: 0 }, 0);
  tl.set(energy.levels, { pipes: 0, accent: 0, glow: 0 }, 0);
  tl.set(energy.accentScale, { value: 0 }, 0);
  tl.set(core.bloom, { strength: 0.5 }, 0);
  wordmark.syllables.forEach((s) => {
    tl.set(s.group.position, { x: s.spreadX }, 0);
    tl.set(s.heat, { value: 0 }, 0);
    s.letters.forEach((l) => {
      tl.set(l.mesh.position, { x: l.from.x, y: l.from.y, z: l.from.z }, 0);
      tl.set(l.mesh.rotation, { x: l.rot.x, y: l.rot.y, z: l.rot.z }, 0);
      tl.set(l.mesh.scale, { x: 0.001, y: 0.001, z: 0.001 }, 0);
    });
  });
  tl.set(el.slogan, { autoAlpha: 0, clipPath: 'inset(0% 0% 0% 100%)', filter: 'blur(10px)', y: 12 }, 0);
  tl.set(el.identityRules, { scaleX: 0 }, 0);
  tl.set(el.identityChars, { autoAlpha: 0, y: 16, filter: 'blur(6px)' }, 0);
  tl.set(el.divisionChars, { autoAlpha: 0, y: 8 }, 0);
  tl.set(el.card, { autoAlpha: 0, y: 40, scale: 0.97 }, 0);
  tl.set(el.cardItems, { autoAlpha: 0, y: 14 }, 0);
  tl.set(el.letterTop, { yPercent: 0 }, 0);
  tl.set(el.letterBottom, { yPercent: 0 }, 0);
  tl.set(el.skip, { autoAlpha: 1 }, 0);
  tl.set(el.replay, { autoAlpha: 0 }, 0);
  tl.set(el.progressWrap, { autoAlpha: 1 }, 0);
  tl.set(el.progress, { scaleX: 0 }, 0);

  // ---------------- 1. The plant wakes up ----------------
  tl.to(el.progress, { scaleX: 1, duration: T.login, ease: 'none' }, 0);
  tl.to(state, { camT: 1, duration: 6.6, ease: 'power1.inOut' }, 0);
  tl.to(core.scene.fog, { density: 0.0105, duration: 7, ease: 'power1.inOut' }, 0);
  tl.to(core.exposure, { value: 1.05, duration: 6, ease: 'power1.inOut' }, 0.2);
  tl.to(L, { hemi: 1, moon: 1, duration: 5, ease: 'power1.in' }, 0.4);
  tl.to(sky.levels, { value: 1, duration: 5 }, 0.4);
  tl.call(() => audio.powerUp(1), null, 0.6);
  [0.9, 1.7, 2.4, 3.1].forEach((at, i) => {
    const f = lights.floods[i];
    if (!f) return;
    tl.call(() => audio.lightOn(f.pan), null, at);
    tl.to(f.level, { value: 0.8, duration: 0.05 }, at)
      .to(f.level, { value: 0.08, duration: 0.07 }, at + 0.06)
      .to(f.level, { value: 0.9, duration: 0.05 }, at + 0.16)
      .to(f.level, { value: 0.35, duration: 0.09 }, at + 0.24)
      .to(f.level, { value: 1, duration: 0.6, ease: 'power2.out' }, at + 0.36);
  });
  tl.to(L, { windows: 1, duration: 0.4, ease: 'steps(3)' }, 2.2);
  tl.to(particles.levels, { dust: 1, duration: 4 }, 1);
  tl.to(energy.levels, { pipes: 1, duration: 2.5 }, 2.6);
  tl.to(L, { flare: 1, duration: 3 }, 1.5);
  tl.to(state, { heroBlend: 1, duration: 3.0, ease: 'power2.inOut' }, 3.4);
  tl.to(state, { push: 1.0, duration: 9.5, ease: 'sine.inOut' }, 4.6);
  tl.to(lights.shaftLevel, { value: 1, duration: 2.5 }, 3.6);
  tl.to(L, { key: 1, duration: 2.0, ease: 'power2.out' }, 4.4);
  tl.to(L, { rim: 1, duration: 3.0 }, 4.8);

  // ---------------- 2. SO · NA · TRA · CH ----------------
  tl.addLabel('letters', T.syllableStart);
  wordmark.syllables.forEach((s, i) => {
    const at = T.syllableStart + i * T.syllableGap;
    tl.call(() => audio.whoosh(0.5, s.pan), null, at - 0.08);
    s.letters.forEach((l, j) => {
      const lt = at + j * 0.08;
      tl.to(l.mesh.position, { x: l.home.x, y: 0, z: 0, duration: 1.1, ease: 'expo.out' }, lt);
      tl.to(l.mesh.rotation, { x: 0, y: 0, z: 0, duration: 1.3, ease: 'expo.out' }, lt);
      tl.to(l.mesh.scale, { x: 1, y: 1, z: 1, duration: 0.7, ease: 'power3.out' }, lt);
    });
    tl.call(() => {
      audio.impact(PITCHES[i], s.pan);
      particles.burst(s.worldCenter(v), 70);
    }, null, at + 0.42);
    tl.to(s.heat, { value: 1, duration: 0.06 }, at + 0.38).to(s.heat, { value: 0, duration: 2.6, ease: 'power2.out' }, at + 0.46);
    tl.to(core.bloom, { strength: 0.95, duration: 0.06 }, at + 0.4).to(core.bloom, { strength: 0.5, duration: 0.8 }, at + 0.47);
  });

  // ---------------- 3. Assemble the wordmark ----------------
  tl.addLabel('assemble', T.assemble);
  tl.call(() => audio.riser(T.impact - T.assemble + 0.05), null, T.assemble);
  wordmark.syllables.forEach((s) => tl.to(s.group.position, { x: s.finalX, duration: 1.15, ease: 'expo.inOut' }, T.assemble));
  const heats = wordmark.syllables.map((s) => s.heat);
  tl.call(() => {
    audio.boom();
    energy.shock();
    particles.burst(v.set(0, wordmark.group.position.y, 0), 220, { speed: 14, spreadX: wordmark.width * 0.9, spreadY: 1.6 });
  }, null, T.impact);
  tl.to(heats, { value: 0.85, duration: 0.06 }, T.impact).to(heats, { value: 0, duration: 2.4, ease: 'power2.out' }, T.impact + 0.08);
  tl.to(core.bloom, { strength: 1.5, duration: 0.08 }, T.impact).to(core.bloom, { strength: 0.55, duration: 1.8, ease: 'power2.out' }, T.impact + 0.1);
  tl.to(core.exposure, { value: 1.35, duration: 0.08 }, T.impact).to(core.exposure, { value: 1.05, duration: 1.5 }, T.impact + 0.1);
  tl.to(L, { sweep: 1, duration: 0.3 }, T.impact)
    .to(L, { sweepX: 16, duration: 1.9, ease: 'power2.inOut' }, T.impact)
    .to(L, { sweep: 0, duration: 0.5 }, T.impact + 1.5);
  tl.to(energy.levels, { glow: 1, duration: 1.5 }, T.impact);
  tl.to(energy.levels, { accent: 1, duration: 0.6 }, T.impact + 0.2);
  tl.to(energy.accentScale, { value: 1, duration: 1.4, ease: 'expo.out' }, T.impact + 0.2);
  tl.to(particles.levels, { embers: 1, duration: 2 }, T.impact + 0.5);

  // ---------------- 4. Slogan + CSC identity ----------------
  tl.addLabel('brand', T.brand);
  tl.call(() => audio.chime(0, 783.99), null, T.brand);
  tl.to(el.slogan, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', filter: 'blur(0px)', y: 0, duration: 1.6, ease: 'power3.out' }, T.brand);
  tl.to(el.identityRules, { scaleX: 1, duration: 1.1, ease: 'expo.out' }, T.brand + 1.0);
  tl.to(el.identityChars, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.8, stagger: 0.12, ease: 'power3.out' }, T.brand + 1.0);
  tl.call(() => audio.chime(-0.2, 1046.5), null, T.brand + 1.1);
  tl.to(el.divisionChars, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.022, ease: 'power2.out' }, T.brand + 1.7);

  // ---------------- 5. Into the login ----------------
  tl.addLabel('login', T.login);
  tl.call(() => { audio.duck(0.22, 2.5); audio.whoosh(1.1, 0.2); }, null, 'login');
  tl.to(state, { loginBlend: 1, duration: 2.2, ease: 'power3.inOut' }, 'login');
  tl.to(el.letterTop, { yPercent: -100, duration: 1.4, ease: 'power3.inOut' }, 'login');
  tl.to(el.letterBottom, { yPercent: 100, duration: 1.4, ease: 'power3.inOut' }, 'login');
  tl.to(el.progressWrap, { autoAlpha: 0, duration: 0.6 }, 'login');
  tl.to(el.skip, { autoAlpha: 0, duration: 0.4 }, 'login');
  tl.to(el.card, { autoAlpha: 1, y: 0, scale: 1, duration: 1.4, ease: 'expo.out' }, 'login+=0.9');
  tl.to(el.cardItems, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out' }, 'login+=1.1');
  tl.call(() => audio.chime(0.3, 1318.5), null, 'login+=1.0');
  tl.to(el.replay, { autoAlpha: 1, duration: 0.6 }, 'login+=1.6');
  tl.call(() => c.onLoginShown(), null, 'login+=1.7');
  tl.addLabel('end', T.login + 2.6);
  tl.set({}, {}, 'end');

  // Make sure the initial state is rendered before the first frame.
  tl.progress(0.0001, true).progress(0, true);
  return tl;
}
