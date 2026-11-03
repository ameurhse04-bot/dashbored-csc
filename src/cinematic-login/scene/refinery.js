import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './materials.js';

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();

function mat4(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

/** Collects geometries per material and merges them → few draw calls for a big plant. */
class Batch {
  constructor() { this.lists = new Map(); }
  add(key, geometry, matrix) {
    if (matrix) geometry.applyMatrix4(matrix);
    if (!this.lists.has(key)) this.lists.set(key, []);
    this.lists.get(key).push(geometry);
  }
  build(materials, { castShadow = true, receiveShadow = true } = {}) {
    const group = new THREE.Group();
    for (const [key, list] of this.lists) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(merged, materials[key]);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.name = `refinery-${key}`;
      group.add(mesh);
    }
    return group;
  }
}

/**
 * Procedural refinery: distillation columns, storage tanks, LPG spheres,
 * pipe racks, lattice structures, heat exchangers, flare stack, buildings.
 * Layout: wordmark at the origin facing +Z, plant behind it (−Z), camera in front.
 */
export function createRefinery(materials) {
  const b = new Batch();
  const r = rng(42);
  const beacons = [];
  const energyPaths = [];
  const windows = [];

  // ---------- Ground ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), materials.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'ground';

  // ---------- Distillation columns ----------
  function column(x, z, rad, h) {
    b.add('steel', new THREE.CylinderGeometry(rad, rad, h, 36, 1), mat4(x, h / 2, z));
    b.add('dark', new THREE.CylinderGeometry(rad * 1.15, rad * 1.25, 2.2, 36), mat4(x, 1.1, z));
    b.add('steel', new THREE.SphereGeometry(rad, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat4(x, h, z));
    for (let y = 5; y < h - 1; y += 4.5) {
      b.add('dark', new THREE.CylinderGeometry(rad + 1.0, rad + 1.0, 0.14, 40, 1, true), mat4(x, y, z));
      b.add('dark', new THREE.RingGeometry(rad, rad + 1.0, 40, 1), mat4(x, y, z, -Math.PI / 2));
      b.add('yellow', new THREE.TorusGeometry(rad + 0.98, 0.04, 6, 48), mat4(x, y + 1.05, z, Math.PI / 2));
      b.add('yellow', new THREE.TorusGeometry(rad + 0.98, 0.03, 6, 48), mat4(x, y + 0.55, z, Math.PI / 2));
    }
    // ladder spine + side pipe
    b.add('dark', new THREE.BoxGeometry(0.5, h - 2, 0.06), mat4(x + rad + 0.3, h / 2, z));
    b.add('pipe', new THREE.CylinderGeometry(0.22, 0.22, h - 1, 12), mat4(x - rad - 0.4, (h - 1) / 2, z + 0.3));
    for (let i = 0; i < 4; i++) {
      const a = r() * Math.PI * 2;
      const y = 4 + r() * (h - 8);
      b.add('pipe', new THREE.CylinderGeometry(0.28, 0.28, 1.4, 12), mat4(x + Math.cos(a) * (rad + 0.5), y, z + Math.sin(a) * (rad + 0.5), 0, -a, Math.PI / 2));
    }
    beacons.push(new THREE.Vector3(x, h + rad + 0.35, z));
    b.add('dark', new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), mat4(x, h + rad - 0.1, z));
  }
  [[-30, -34, 2.0, 38], [-14, -42, 1.6, 30], [4, -48, 2.4, 46], [20, -38, 1.4, 26], [36, -46, 2.0, 40], [-46, -52, 1.8, 34], [52, -30, 1.5, 28]]
    .forEach(([x, z, rad, h]) => column(x, z, rad, h));

  // ---------- Storage tanks ----------
  function tank(x, z, rad, h) {
    b.add('tank', new THREE.CylinderGeometry(rad, rad, h, 56, 1), mat4(x, h / 2, z));
    b.add('tank', new THREE.ConeGeometry(rad * 1.01, h * 0.14, 56, 1), mat4(x, h + h * 0.07, z));
    b.add('dark', new THREE.TorusGeometry(rad + 0.15, 0.18, 6, 64), mat4(x, h - 0.2, z, Math.PI / 2));
    b.add('dark', new THREE.TorusGeometry(rad + 0.08, 0.1, 6, 64), mat4(x, h * 0.5, z, Math.PI / 2));
    b.add('orange', new THREE.CylinderGeometry(rad + 0.02, rad + 0.02, 0.6, 56, 1, true), mat4(x, h * 0.78, z));
    // spiral-ish stair stringer
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, a = t * Math.PI * 0.9;
      pts.push(new THREE.Vector3(x + Math.cos(a) * (rad + 0.6), t * h, z + Math.sin(a) * (rad + 0.6)));
    }
    b.add('dark', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.12, 6, false));
  }
  [[-20, -92, 12, 14], [14, -98, 14, 15], [46, -86, 10, 12], [-56, -82, 9, 11], [76, -62, 11, 13], [-84, -48, 10, 12]]
    .forEach(([x, z, rad, h]) => tank(x, z, rad, h));

  // ---------- LPG spheres ----------
  function sphere(x, z, rad) {
    const cy = rad + 4;
    b.add('tank', new THREE.SphereGeometry(rad, 48, 32), mat4(x, cy, z));
    b.add('dark', new THREE.TorusGeometry(rad + 0.05, 0.16, 8, 64), mat4(x, cy, z, Math.PI / 2));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.add('steel', new THREE.CylinderGeometry(0.32, 0.32, cy, 10), mat4(x + Math.cos(a) * rad * 0.98, cy / 2, z + Math.sin(a) * rad * 0.98));
    }
    b.add('pipe', new THREE.CylinderGeometry(0.3, 0.3, 4.4, 12), mat4(x, 2.2, z));
    beacons.push(new THREE.Vector3(x, cy + rad + 0.3, z));
  }
  sphere(-58, -12, 6); sphere(-64, 12, 5.4); sphere(62, -10, 6); sphere(70, 14, 5);

  // ---------- Pipe racks ----------
  const rackPipes = [
    { y: 0, z: -1.6, r: 0.42, m: 'pipe' }, { y: 0, z: -0.6, r: 0.3, m: 'orange' }, { y: 0, z: 0.3, r: 0.36, m: 'pipe' },
    { y: 0, z: 1.2, r: 0.24, m: 'blue' }, { y: 0, z: 1.9, r: 0.2, m: 'pipe' },
    { y: 2.5, z: -1.4, r: 0.3, m: 'blue' }, { y: 2.5, z: -0.3, r: 0.46, m: 'pipe' }, { y: 2.5, z: 0.9, r: 0.26, m: 'orange' }, { y: 2.5, z: 1.8, r: 0.22, m: 'pipe' },
  ];
  /** Rack running from a→b on the ground plane (2D points), pipes at y = 4.6 and 7.1. */
  function rack(ax, az, bx, bz, energyEvery = [1, 6]) {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
    for (let s = 0; s <= len; s += 6) {
      const cx = ax + ux * s, cz = az + uz * s;
      for (const side of [-2.4, 2.4]) {
        b.add('dark', new THREE.BoxGeometry(0.35, 7.4, 0.35), mat4(cx + nx * side, 3.7, cz + nz * side));
      }
      for (const y of [4.3, 6.8]) b.add('dark', new THREE.BoxGeometry(0.3, 0.3, 5.2), mat4(cx, y, cz, 0, -ang, 0));
    }
    // longitudinal stringers
    for (const side of [-2.4, 2.4]) for (const y of [4.3, 6.8]) {
      b.add('dark', new THREE.BoxGeometry(len, 0.18, 0.18), mat4(ax + ux * len / 2 + nx * side, y + 0.05, az + uz * len / 2 + nz * side, 0, -ang, 0));
    }
    rackPipes.forEach((p, i) => {
      const y = 4.3 + 0.2 + p.r + p.y;
      const ox = nx * p.z, oz = nz * p.z;
      b.add(p.m, new THREE.CylinderGeometry(p.r, p.r, len, 16, 1), mat4(ax + ux * len / 2 + ox, y, az + uz * len / 2 + oz, 0, -ang, Math.PI / 2));
      // flanges
      for (let s = 3; s < len; s += 12) {
        b.add('dark', new THREE.CylinderGeometry(p.r * 1.3, p.r * 1.3, 0.16, 16), mat4(ax + ux * s + ox, y, az + uz * s + oz, 0, -ang, Math.PI / 2));
      }
      if (energyEvery.includes(i)) {
        energyPaths.push({
          curve: new THREE.LineCurve3(new THREE.Vector3(ax + ox, y, az + oz), new THREE.Vector3(bx + ox, y, bz + oz)),
          radius: p.r * 1.06,
          color: p.m === 'orange' ? 'orange' : 'blue',
        });
      }
    });
  }
  rack(-80, -16, 80, -16, [1, 6]);       // main E-W rack behind the wordmark
  rack(-24, 62, -24, -16, [3, 7]);       // left N-S rack (camera glides along it)
  rack(28, 40, 28, -16, [1]);            // right N-S rack

  // Elbow pipes rising from the main rack into columns
  [[-30, -34, 2.0], [4, -48, 2.4], [36, -46, 2.0]].forEach(([x, z, rad], i) => {
    const pts = [
      new THREE.Vector3(x - 4, 5.2, -16), new THREE.Vector3(x - 3, 5.2, -22),
      new THREE.Vector3(x - rad - 0.8, 6, z + rad + 2), new THREE.Vector3(x - rad - 0.6, 14, z + rad * 0.4),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    b.add(i === 1 ? 'orange' : 'pipe', new THREE.TubeGeometry(curve, 48, 0.32, 12, false));
    energyPaths.push({ curve, radius: 0.34, color: i === 1 ? 'orange' : 'blue' });
  });

  // ---------- Lattice structures ----------
  function lattice(x, z, w, h) {
    const hw = w / 2;
    for (const [cx, cz] of [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]]) b.add('dark', new THREE.BoxGeometry(0.3, h, 0.3), mat4(x + cx, h / 2, z + cz));
    for (let y = 3; y < h; y += 3) {
      b.add('dark', new THREE.BoxGeometry(w, 0.2, 0.2), mat4(x, y, z - hw));
      b.add('dark', new THREE.BoxGeometry(w, 0.2, 0.2), mat4(x, y, z + hw));
      b.add('dark', new THREE.BoxGeometry(0.2, 0.2, w), mat4(x - hw, y, z));
      b.add('dark', new THREE.BoxGeometry(0.2, 0.2, w), mat4(x + hw, y, z));
      const diag = Math.hypot(w, 3);
      const a = Math.atan2(3, w);
      b.add('dark', new THREE.BoxGeometry(diag, 0.12, 0.12), mat4(x, y - 1.5, z + hw, 0, 0, a));
      b.add('dark', new THREE.BoxGeometry(diag, 0.12, 0.12), mat4(x, y - 1.5, z - hw, 0, 0, -a));
      if (y % 6 === 0) b.add('dark', new THREE.BoxGeometry(w + 0.6, 0.12, w + 0.6), mat4(x, y, z));
    }
    beacons.push(new THREE.Vector3(x, h + 0.3, z));
  }
  lattice(-8, -28, 3.2, 24); lattice(30, -24, 2.6, 21); lattice(-40, -26, 2.8, 18);

  // ---------- Heat exchangers ----------
  function exchanger(x, z, len, rad, rot = 0) {
    b.add('steel', new THREE.CylinderGeometry(rad, rad, len, 24), mat4(x, rad + 1.2, z, 0, rot, Math.PI / 2));
    b.add('dark', new THREE.SphereGeometry(rad * 1.02, 20, 10), mat4(x + Math.cos(rot) * len / 2, rad + 1.2, z - Math.sin(rot) * len / 2));
    for (const s of [-len * 0.3, len * 0.3]) b.add('dark', new THREE.BoxGeometry(0.6, rad + 1.2, rad * 1.8), mat4(x + Math.cos(rot) * s, (rad + 1.2) / 2, z - Math.sin(rot) * s, 0, rot, 0));
  }
  exchanger(10, -24, 9, 1.1); exchanger(12, -28, 9, 1.1); exchanger(-34, -6, 8, 0.9, Math.PI / 2); exchanger(40, 4, 7, 0.9, Math.PI / 2);

  // ---------- Flare stack ----------
  const flareTop = new THREE.Vector3(78, 72, -120);
  b.add('steel', new THREE.CylinderGeometry(0.9, 1.6, 72, 20), mat4(78, 36, -120));
  b.add('dark', new THREE.CylinderGeometry(2.4, 2.4, 0.3, 24), mat4(78, 66, -120));
  b.add('orange', new THREE.CylinderGeometry(1.0, 1.0, 1.5, 20), mat4(78, 71.2, -120));
  b.add('steel', new THREE.CylinderGeometry(0.5, 0.9, 40, 14), mat4(-110, 20, -150));

  // ---------- Buildings (control room / substations) ----------
  function building(x, z, w, h, d, rot = 0) {
    b.add('steel', new THREE.BoxGeometry(w, h, d), mat4(x, h / 2, z, 0, rot, 0));
    b.add('dark', new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), mat4(x, h + 0.2, z, 0, rot, 0));
    const win = new THREE.BoxGeometry(w * 0.86, 0.9, d + 0.06);
    b.add('window', win, mat4(x, h * 0.62, z, 0, rot, 0));
    windows.push({ x, z });
  }
  building(42, 22, 14, 5, 8, 0.1); building(-44, 34, 10, 4.5, 7, -0.2); building(-4, -64, 16, 6, 9);

  // ---------- Far silhouettes ----------
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI * 0.95 + r() * Math.PI * 0.9;
    const dist = 170 + r() * 160;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
    if (r() < 0.55) {
      const h = 10 + r() * 40, rad = 1 + r() * 2.5;
      b.add('dark', new THREE.CylinderGeometry(rad, rad, h, 10), mat4(x, h / 2, z));
      if (r() < 0.4) beacons.push(new THREE.Vector3(x, h + 0.4, z));
    } else {
      const w = 8 + r() * 25, h = 4 + r() * 14;
      b.add('dark', new THREE.BoxGeometry(w, h, 6 + r() * 10), mat4(x, h / 2, z, 0, r() * Math.PI, 0));
    }
  }

  const group = b.build(materials);
  group.add(ground);
  group.name = 'refinery';

  // Aviation beacons (instanced, blinking handled by material color pulse)
  const beaconMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 10, 8), materials.beacon, beacons.length);
  beacons.forEach((p, i) => beaconMesh.setMatrixAt(i, mat4(p.x, p.y, p.z)));
  beaconMesh.instanceMatrix.needsUpdate = true;
  group.add(beaconMesh);

  return {
    group,
    flareTop,
    energyPaths,
    update(time) {
      const blink = 0.5 + 0.5 * Math.sin(time * 2.4);
      const on = blink * blink * blink;
      materials.beacon.color.setRGB(0.25 + 4 * on, 0.02 + 0.2 * on, 0.01 + 0.1 * on);
    },
    dispose() {
      group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    },
  };
}
