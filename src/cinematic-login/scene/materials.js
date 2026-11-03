import * as THREE from 'three';

/** Deterministic PRNG so the procedural textures look identical on every load. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(size, draw, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  draw(g, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = aniso;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function speckle(g, size, r, count, alpha, light = true) {
  for (let i = 0; i < count; i++) {
    const v = light ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    const s = 1 + r() * 2.5;
    g.fillRect(r() * size, r() * size, s, s);
  }
}

/** Concrete slabs with expansion joints, stains and oil marks. */
function drawConcrete(g, size, rough = false) {
  const r = rng(rough ? 11 : 7);
  g.fillStyle = rough ? '#d0d0d0' : '#8a8c8f';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const x = r() * size, y = r() * size, rad = 20 + r() * 120;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.6;
    const a = (rough ? 0.12 : 0.18) * r();
    grd.addColorStop(0, dark ? `rgba(20,18,16,${a})` : `rgba(255,255,255,${a * 0.6})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  speckle(g, size, r, 9000, 0.12, true);
  speckle(g, size, r, 9000, 0.16, false);
  g.strokeStyle = rough ? 'rgba(255,255,255,0.7)' : 'rgba(10,10,12,0.55)';
  g.lineWidth = 3;
  const step = size / 4;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, size); g.stroke();
    g.beginPath(); g.moveTo(0, i * step); g.lineTo(size, i * step); g.stroke();
  }
}

/** Painted steel sheet: vertical rain streaks, weld seams, grime at the bottom. */
function drawPanels(g, size, base, seed) {
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const x = r() * size, w = 1 + r() * 4, h = size * (0.1 + r() * 0.6), y = r() * size * 0.5;
    const grd = g.createLinearGradient(0, y, 0, y + h);
    grd.addColorStop(0, 'rgba(30,28,25,0)');
    grd.addColorStop(0.3, `rgba(30,28,25,${0.05 + r() * 0.12})`);
    grd.addColorStop(1, 'rgba(30,28,25,0)');
    g.fillStyle = grd;
    g.fillRect(x, y, w, h);
  }
  g.strokeStyle = 'rgba(15,15,15,0.35)';
  g.lineWidth = 2;
  for (let i = 1; i < 6; i++) { const y = (i / 6) * size; g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke(); }
  for (let i = 1; i < 4; i++) { const x = (i / 4) * size + (r() - 0.5) * 20; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke(); }
  speckle(g, size, r, 4000, 0.08, false);
}

/** Fine horizontal brushing used as a roughness map on the metallic letters. */
function drawBrushed(g, size) {
  const r = rng(23);
  g.fillStyle = '#7a7a7a';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const v = Math.floor(90 + r() * 120);
    g.fillStyle = `rgba(${v},${v},${v},${0.15 + r() * 0.35})`;
    g.fillRect(r() * size, r() * size, 20 + r() * 220, 1);
  }
}

/** Soft round sprite for particles. */
export function createDotTexture() {
  return canvasTexture(64, (g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  }, { srgb: false });
}

/**
 * Shared PBR material library for the refinery.
 * @param {THREE.WebGLRenderer} renderer
 */
export function createMaterials(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const concreteMap = canvasTexture(1024, (g, s) => drawConcrete(g, s, false), { repeat: [40, 40], aniso });
  const concreteRough = canvasTexture(1024, (g, s) => drawConcrete(g, s, true), { repeat: [40, 40], srgb: false, aniso });
  const panelLight = canvasTexture(512, (g, s) => drawPanels(g, s, '#d8dde2', 3), { repeat: [3, 2], aniso });
  const panelSteel = canvasTexture(512, (g, s) => drawPanels(g, s, '#b4bcc4', 5), { repeat: [2, 3], aniso });
  const brushed = canvasTexture(512, drawBrushed, { repeat: [0.35, 0.35], srgb: false, aniso });

  const textures = [concreteMap, concreteRough, panelLight, panelSteel, brushed];

  const materials = {
    ground: new THREE.MeshStandardMaterial({ map: concreteMap, roughnessMap: concreteRough, color: 0x9a9da2, roughness: 0.82, metalness: 0.05 }),
    steel: new THREE.MeshStandardMaterial({ map: panelSteel, color: 0xc4ccd4, metalness: 0.6, roughness: 0.42 }),
    tank: new THREE.MeshStandardMaterial({ map: panelLight, color: 0xe2e6ea, metalness: 0.25, roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2c3540, metalness: 0.75, roughness: 0.5 }),
    pipe: new THREE.MeshStandardMaterial({ map: panelSteel, color: 0x8794a1, metalness: 0.85, roughness: 0.32 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xd8661a, metalness: 0.35, roughness: 0.42 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x2a5b93, metalness: 0.45, roughness: 0.38 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.3, roughness: 0.5 }),
    window: new THREE.MeshStandardMaterial({ color: 0x0b1018, emissive: 0xbfd8ff, emissiveIntensity: 0, roughness: 0.2, metalness: 0.1 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff0d6, emissiveIntensity: 0, roughness: 0.3 }),
    beacon: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.15, 0.08), toneMapped: true }),
  };

  return {
    ...materials,
    brushed,
    dispose() {
      textures.forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}
