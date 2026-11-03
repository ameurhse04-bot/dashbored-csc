import * as THREE from 'three';

const UP = new THREE.Vector3(0, -1, 0);

/** Additive fresnel cone that fakes light scattering in fog (a real mesh, not a CSS effect). */
function createVolumetricCone(length, radius, color) {
  const geometry = new THREE.CylinderGeometry(0.25, radius, length, 40, 12, true);
  geometry.translate(0, -length / 2, 0);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vView; varying float vAlong; varying float vDist; varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        vAlong = uv.y;
        vDist = length(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uIntensity, uTime;
      varying vec3 vN; varying vec3 vView; varying float vAlong; varying float vDist; varying vec3 vWorld;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        float f = abs(dot(normalize(vN), normalize(vView)));
        f = f * f * f;
        float along = vAlong * vAlong;
        float dust = 0.82 + 0.18 * sin(vWorld.y * 1.7 + uTime * 0.6) * sin(vWorld.x * 0.9 - uTime * 0.4);
        float fade = exp(-vDist * 0.009);
        float a = f * along * uIntensity * dust * fade * 0.32;
        a += (hash(floor(vWorld * 6.0)) - 0.5) * 0.004 * uIntensity;
        gl_FragColor = vec4(uColor * a, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

/**
 * All lights of the scene. `levels` holds 0..1 values that GSAP tweens; the
 * update() call maps them to physical intensities every frame.
 */
export function createLighting(scene, materials, quality) {
  const levels = { hemi: 0, moon: 0, key: 0, rim: 0, sweep: 0, sweepX: -16, windows: 0, flare: 0.35 };
  const group = new THREE.Group();
  group.name = 'lighting';

  const hemi = new THREE.HemisphereLight(0x5b7ea6, 0x24180f, 0);
  group.add(hemi);
  const ambient = new THREE.AmbientLight(0x1b2738, 0.25); // visibility floor even in the darkest frame
  group.add(ambient);

  const moon = new THREE.DirectionalLight(0x9cb8de, 0);
  moon.position.set(-70, 90, 50);
  moon.target.position.set(0, 0, -20);
  if (quality.shadows) {
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const c = moon.shadow.camera;
    c.left = -90; c.right = 90; c.top = 90; c.bottom = -90; c.near = 10; c.far = 260;
    moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.04;
  }
  group.add(moon, moon.target);

  // ---------- Floodlight masts ----------
  const floods = [];
  const mastDefs = [
    { pos: [-32, 0, 26], aim: [-22, 0, -4], color: 0xffe2b8 },
    { pos: [-12, 0, -4], aim: [-6, 0, -36], color: 0xdbe8ff },
    { pos: [34, 0, 20], aim: [22, 0, -18], color: 0xffe2b8 },
    { pos: [16, 0, -8], aim: [28, 0, -40], color: 0xdbe8ff },
  ];
  const poleGeo = new THREE.CylinderGeometry(0.22, 0.32, 22, 10);
  const headGeo = new THREE.BoxGeometry(2.6, 1.0, 0.5);
  const faceGeo = new THREE.PlaneGeometry(2.3, 0.75);
  mastDefs.forEach((d, i) => {
    const base = new THREE.Vector3(...d.pos);
    const head = base.clone().setY(22.4);
    const target = new THREE.Vector3(...d.aim);
    const pole = new THREE.Mesh(poleGeo, materials.dark);
    pole.position.copy(base).setY(11);
    pole.castShadow = true;
    const headMesh = new THREE.Mesh(headGeo, materials.dark);
    headMesh.position.copy(head);
    headMesh.lookAt(target);
    const lampMat = materials.lamp.clone();
    const face = new THREE.Mesh(faceGeo, lampMat);
    face.position.set(0, 0, 0.26);
    headMesh.add(face);

    const spot = new THREE.SpotLight(d.color, 0, 110, 0.42, 0.65, 1.4);
    spot.position.copy(head);
    spot.target.position.copy(target);

    const dir = target.clone().sub(head);
    const cone = createVolumetricCone(dir.length() * 1.05, Math.tan(0.42) * dir.length() * 0.9, d.color);
    cone.position.copy(head);
    cone.quaternion.setFromUnitVectors(UP, dir.normalize());
    if (!quality.volumetrics) cone.visible = false;

    group.add(pole, headMesh, spot, spot.target, cone);
    floods.push({ level: { value: 0 }, spot, lampMat, cone, pan: Math.max(-1, Math.min(1, d.pos[0] / 34)) });
  });

  // ---------- Wordmark lights ----------
  const key = new THREE.SpotLight(0xf3f6ff, 0, 60, 0.5, 0.8, 1.2);
  key.position.set(4, 24, 18);
  key.target.position.set(0, 5.5, 0);
  group.add(key, key.target);

  const rimOrange = new THREE.PointLight(0xff7a24, 0, 30, 1.6);
  rimOrange.position.set(-9, 7.5, -3.5);
  const rimBlue = new THREE.PointLight(0x4f8dff, 0, 30, 1.6);
  rimBlue.position.set(9, 7.0, -3.5);
  const sweep = new THREE.PointLight(0xffffff, 0, 14, 1.4);
  sweep.position.set(-16, 6.2, 3.2);
  group.add(rimOrange, rimBlue, sweep);

  // Backlight shaft behind the wordmark
  const shaft = createVolumetricCone(30, 9, 0x9ec4ff);
  shaft.position.set(0, 30, -6);
  shaft.quaternion.setFromUnitVectors(UP, new THREE.Vector3(0, -1, 0.12).normalize());
  if (!quality.volumetrics) shaft.visible = false;
  group.add(shaft);
  const shaftLevel = { value: 0 };

  // Flare glow
  const flare = new THREE.PointLight(0xff7b2e, 0, 160, 1.2);
  group.add(flare);

  scene.add(group);

  return {
    group,
    levels,
    floods,
    shaftLevel,
    setFlarePosition(v) { flare.position.copy(v).add(new THREE.Vector3(0, 4, 0)); },
    update(time) {
      hemi.intensity = 0.04 + levels.hemi * 0.85;
      ambient.intensity = 0.22 + levels.hemi * 0.18;
      moon.intensity = levels.moon * 0.9;
      scene.environmentIntensity = levels.hemi * 0.32;
      floods.forEach((f) => {
        const v = f.level.value;
        f.spot.intensity = v * 900;
        f.lampMat.emissiveIntensity = v * 7;
        f.cone.material.uniforms.uIntensity.value = v;
        f.cone.material.uniforms.uTime.value = time;
      });
      shaft.material.uniforms.uIntensity.value = shaftLevel.value * 0.7;
      shaft.material.uniforms.uTime.value = time;
      key.intensity = levels.key * 1400;
      rimOrange.intensity = levels.rim * 260 * (0.92 + 0.08 * Math.sin(time * 1.3));
      rimBlue.intensity = levels.rim * 200;
      sweep.intensity = levels.sweep * 220;
      sweep.position.x = levels.sweepX;
      materials.window.emissiveIntensity = levels.windows * 1.6;
      const flick = 0.82 + 0.18 * Math.sin(time * 11.0) * Math.sin(time * 7.3 + 1.3);
      flare.intensity = (0.35 + levels.flare * 0.65) * 9000 * flick;
    },
    dispose() {
      poleGeo.dispose(); headGeo.dispose(); faceGeo.dispose();
      group.traverse((o) => { if (o.isMesh && o.material.isShaderMaterial) { o.geometry.dispose(); o.material.dispose(); } });
      floods.forEach((f) => f.lampMat.dispose());
      scene.remove(group);
    },
  };
}
