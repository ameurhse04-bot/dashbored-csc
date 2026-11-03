import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

export const SYLLABLES = ['SO', 'NA', 'TRA', 'CH'];
export const WORD_Y = 5.6;

/** Where each syllable flies in from (local offset), its spin, and its stereo position. */
const ENTRIES = [
  { from: [-24, 1.5, 8], rot: [0.4, 2.6, 0.3], pan: -0.7, spread: -2.2 },
  { from: [0, 17, -6], rot: [-2.4, 0.3, 0.2], pan: -0.25, spread: -0.75 },
  { from: [2, -12, -22], rot: [2.1, -0.4, -0.3], pan: 0.25, spread: 0.75 },
  { from: [24, -1, 8], rot: [-0.3, -2.6, -0.3], pan: 0.7, spread: 2.2 },
];

/**
 * Real extruded 3D wordmark built from a typeface, split into the syllables
 * SO · NA · TRA · CH, each with its own metal materials so it can "glow hot"
 * when it lands.
 */
export async function createWordmark({ fontUrl, envMap, brushed, size = 2.4 }) {
  const font = await new FontLoader().loadAsync(fontUrl);
  const data = font.data;
  const scale = size / data.resolution;
  const depth = 0.55;
  const tracking = size * 0.05;

  const geoCache = new Map();
  const capHeight = (data.glyphs.S ? 700 : 700) * scale;
  function geometryFor(ch) {
    if (geoCache.has(ch)) return geoCache.get(ch);
    const g = new TextGeometry(ch, {
      font, size, depth, curveSegments: 10,
      bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelOffset: 0, bevelSegments: 5,
    });
    g.computeBoundingBox();
    const bb = g.boundingBox;
    g.translate(-(bb.min.x + bb.max.x) / 2, -capHeight / 2, -depth / 2);
    g.computeVertexNormals();
    geoCache.set(ch, g);
    return g;
  }

  // Layout pass
  let cursor = 0;
  const layout = [];
  SYLLABLES.forEach((syl, si) => {
    [...syl].forEach((ch) => {
      const glyph = data.glyphs[ch];
      const center = cursor + ((glyph.x_min + glyph.x_max) / 2) * scale;
      layout.push({ ch, si, center });
      cursor += glyph.ha * scale + tracking;
    });
  });
  const width = cursor - tracking;
  const offset = -width / 2;

  const root = new THREE.Group();
  root.name = 'wordmark';
  root.position.set(0, WORD_Y, 0);
  const inner = new THREE.Group();
  root.add(inner);

  const syllables = SYLLABLES.map((text, si) => {
    const items = layout.filter((l) => l.si === si);
    const sylCenter = (items[0].center + items[items.length - 1].center) / 2 + offset;
    const face = new THREE.MeshPhysicalMaterial({
      color: 0xe3e8ee, metalness: 1, roughness: 0.42, roughnessMap: brushed,
      envMap, envMapIntensity: 1.35, clearcoat: 0.55, clearcoatRoughness: 0.18,
      emissive: 0xff5410, emissiveIntensity: 0,
    });
    const side = new THREE.MeshPhysicalMaterial({
      color: 0x5b6c80, metalness: 1, roughness: 0.3, envMap, envMapIntensity: 1.05,
      emissive: 0xff6a1c, emissiveIntensity: 0,
    });
    const group = new THREE.Group();
    group.position.x = sylCenter;
    inner.add(group);
    const entry = ENTRIES[si];
    const letters = items.map((l, li) => {
      const mesh = new THREE.Mesh(geometryFor(l.ch), [face, side]);
      mesh.castShadow = true;
      const home = new THREE.Vector3(l.center + offset - sylCenter, 0, 0);
      const jitter = (li - (items.length - 1) / 2) * 1.6;
      const from = new THREE.Vector3(home.x + entry.from[0] + jitter, entry.from[1] + jitter * 0.4, entry.from[2] - li * 1.5);
      const rot = new THREE.Euler(entry.rot[0] + li * 0.3, entry.rot[1] - li * 0.2, entry.rot[2] + li * 0.4);
      mesh.position.copy(from);
      mesh.rotation.copy(rot);
      mesh.scale.setScalar(0.001);
      group.add(mesh);
      return { mesh, home, from, rot };
    });
    const heat = { value: 0 };
    return {
      text, group, letters, face, side, heat,
      pan: entry.pan,
      finalX: sylCenter,
      spreadX: sylCenter + entry.spread,
      worldCenter(target = new THREE.Vector3()) { return group.getWorldPosition(target); },
    };
  });

  const float = { amount: 1 };

  return {
    group: root,
    syllables,
    width,
    height: capHeight,
    /** World-space y of the lower edge of the letters */
    bottomY: WORD_Y - capHeight / 2,
    float,
    update(time, pointer) {
      syllables.forEach((s) => {
        const h = s.heat.value;
        s.face.emissiveIntensity = h * 1.6;
        s.side.emissiveIntensity = h * 3.2;
      });
      inner.position.y = Math.sin(time * 0.6) * 0.08 * float.amount;
      inner.rotation.y = (Math.sin(time * 0.23) * 0.035 + pointer.x * 0.06) * float.amount;
      inner.rotation.x = (pointer.y * 0.03) * float.amount;
    },
    dispose() {
      geoCache.forEach((g) => g.dispose());
      syllables.forEach((s) => { s.face.dispose(); s.side.dispose(); });
    },
  };
}
