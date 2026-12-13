// targets.js — the 5 food stalls, 3 drop targets and the Golden Stall.
// Each stall is a little booth with a striped awning and a round target in
// front: hit the target to light the stall. Light all five and the Golden
// Stall in the centre wakes up for the jackpot. Drop targets fall flat
// when hit and stand back up when the bank is cleared.
import * as THREE from 'three';
import { P } from './render.js';
import { gsap } from 'gsap';
import { GLTFLoader } from 'three-gltf-loader';

// Blender-made stall model (rounded booth, curved striped awning, hanging
// lanterns, syrup jars). Loaded once, cloned for the five stalls; if the
// load fails the primitive booth below is the fallback, never a blank table.
let stallModel = null;
export async function loadStallModel() {
  try {
    const gltf = await new GLTFLoader().loadAsync('assets/stall.glb');
    stallModel = gltf.scene;
  } catch { stallModel = null; }
  return stallModel !== null;
}
window.__STALL_MODEL__ = () => stallModel !== null;

export const STALLS = [
  { id: 'stall-sate', name: 'SATE', x: -3.42, y: 1.62, face: 1, color: 0xff7a2e, awning: 0xff2e4d },
  { id: 'stall-bakso', name: 'BAKSO', x: 2.82, y: 1.78, face: -1, color: 0xffb84d, awning: 0x14b8a6 },
  { id: 'stall-es', name: 'ES CAMPUR', x: -3.42, y: -0.62, face: 1, color: 0x37e0ff, awning: 0x2e7bff },
  { id: 'stall-jagung', name: 'JAGUNG', x: 2.82, y: -0.52, face: -1, color: 0xffe95e, awning: 0xff9a2e },
  { id: 'stall-kopi', name: 'KOPI', x: 0.95, y: 1.62, face: 0, color: 0xc98a4b, awning: 0x7a2b8f },
];
export const DROPS = [
  { id: 'drop-0', x: -2.25, y: 0.95 },
  { id: 'drop-1', x: -1.62, y: 0.95 },
  { id: 'drop-2', x: -0.99, y: 0.95 },
];
export const GOLDEN = { id: 'golden', x: -0.15, y: 0.35 };

function stallBooth(render, s) {
  const group = new THREE.Group();
  if (stallModel) {
    const booth = stallModel.clone(true);
    booth.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      // Recolour the awning stripes and lanterns per stall; clone the
      // material first so the five booths do not share one tint.
      if (o.material && (o.material.name === 'awning_red' || o.material.name === 'lantern_pink')) {
        o.material = o.material.clone();
        const isAwning = o.material.name === 'awning_red';
        o.material.color.set(isAwning ? s.awning : s.color);
        if (o.material.emissive) {
          o.material.emissive.set(isAwning ? s.awning : s.color);
          o.material.emissiveIntensity = isAwning ? 0.38 : 0.9;
        }
      }
    });
    booth.scale.set(0.8, 0.75, 1.0); // chunky Masagini proportions: wider and deeper than tall
    group.add(booth);
    const plate = render.textPlate(s.name, 1.05, 0.3, '#2a0a3a', '#ffe9a8');
    plate.position.set(0, 1.86, 0);
    plate.rotation.x = -0.5;
    group.add(plate);
    group.position.copy(P(s.x, s.y, 0));
    if (s.face !== 0) group.rotation.y = s.face > 0 ? Math.PI / 2 : -Math.PI / 2;
    render.scene.add(group);
    return group;
  }
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.8 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.5, 0.95), wood);
  counter.position.y = 0.25; counter.castShadow = true; group.add(counter);
  const plate = render.textPlate(s.name, 1.05, 0.3, '#2a0a3a', '#ffe9a8');
  plate.position.set(0, 1.52, 0);
  plate.rotation.x = -0.5;
  group.add(plate);
  group.scale.setScalar(1.28);
  group.position.copy(P(s.x, s.y, 0));
  if (s.face !== 0) group.rotation.y = s.face > 0 ? Math.PI / 2 : -Math.PI / 2;
  render.scene.add(group);
  return group;
}

export function createTargets(ctx) {
  const { physics, render } = ctx;
  const state = { lit: new Set(), dropsDown: new Set() };

  for (const s of STALLS) {
    stallBooth(render, s);
    // The booth body itself is solid; the scoring target stands in front.
    physics.box(s.x, s.y, 0.42, 0.5);
    const tx = s.face === 0 ? s.x : s.x + s.face * 0.62;
    const ty = s.face === 0 ? s.y - 0.72 : s.y;
    const col = physics.disc(tx, ty, 0.3, 0.85);
    physics.onContact(col, (ball) => ctx.onHit(s.id, ball));
    const mat = new THREE.MeshStandardMaterial({ color: s.color, emissive: s.color,
      emissiveIntensity: 0.4, roughness: 0.3 });
    mat.userData.baseGlow = 0.4;
    const target = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 26), mat);
    disc.castShadow = true; target.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 10, 30),
      new THREE.MeshBasicMaterial({ color: 0xfff6e0 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; target.add(ring);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.14),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    star.position.y = 0.16; target.add(star);
    target.position.copy(P(tx, ty, 0.3));
    render.scene.add(target);
    render.registerVisual(s.id, target, [mat]);
    s.targetPos = { x: tx, y: ty };
  }

  const dropMeshes = new Map();
  for (const d of DROPS) {
    const col = physics.box(d.x, d.y, 0.24, 0.1, 0, 0.5);
    d.collider = col;
    physics.onContact(col, (ball) => ctx.onHit(d.id, ball));
    const mat = new THREE.MeshStandardMaterial({ color: 0xff5f9e, emissive: 0xff2e88,
      emissiveIntensity: 0.65, roughness: 0.35 });
    mat.userData.baseGlow = 0.65;
    const mesh = new THREE.Group();
    const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.16), mat);
    plateMesh.position.y = 0.31; plateMesh.castShadow = true; mesh.add(plateMesh);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    lamp.position.y = 0.72; mesh.add(lamp);
    mesh.position.copy(P(d.x, d.y, 0));
    render.scene.add(mesh);
    dropMeshes.set(d.id, mesh);
    render.registerVisual(d.id, mesh, [mat]);
  }

  // The Golden Stall: a gilded booth medallion in the middle of the street.
  {
    const col = physics.disc(GOLDEN.x, GOLDEN.y, 0.42, 0.8);
    physics.onContact(col, (ball) => ctx.onHit(GOLDEN.id, ball));
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xffaa00,
      emissiveIntensity: 0.45, metalness: 0.75, roughness: 0.25 });
    mat.userData.baseGlow = 0.45;
    const group = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 0.3, 30), mat);
    disc.position.y = 0.15; disc.castShadow = true; group.add(disc);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.42, 6),
      new THREE.MeshStandardMaterial({ color: 0xff2e4d, emissive: 0xff2e4d, emissiveIntensity: 0.4 }));
    roof.position.y = 0.78; group.add(roof);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xfff6b0 }));
    orb.position.y = 1.08; group.add(orb);
    const plate = render.textPlate('GOLDEN', 0.95, 0.26, '#5a2c00', '#ffe95e');
    plate.position.set(0, 0.52, 0.42); plate.rotation.x = -0.35; group.add(plate);
    group.position.copy(P(GOLDEN.x, GOLDEN.y, 0));
    render.scene.add(group);
    render.registerVisual(GOLDEN.id, group, [mat]);
  }

  return {
    state,
    lightStall(id) {
      const was = state.lit.has(id);
      state.lit.add(id);
      render.setGlow(id, true);
      return !was;
    },
    allLit: () => state.lit.size >= STALLS.length,
    litCount: () => state.lit.size,
    resetStalls() {
      state.lit.clear();
      for (const s of STALLS) render.setGlow(s.id, false);
      render.setGlow(GOLDEN.id, false);
    },
    dropTarget(id) {
      if (state.dropsDown.has(id)) return false;
      state.dropsDown.add(id);
      const mesh = dropMeshes.get(id);
      gsap.to(mesh.rotation, { x: -1.35, duration: 0.28, ease: 'power3.in' });
      gsap.to(mesh.position, { y: -0.18, duration: 0.28 });
      const d = DROPS.find((x) => x.id === id);
      if (d?.collider) d.collider.setSensor(true);
      return true;
    },
    resetDrops() {
      state.dropsDown.clear();
      for (const d of DROPS) {
        const mesh = dropMeshes.get(d.id);
        gsap.to(mesh.rotation, { x: 0, duration: 0.4, ease: 'back.out(2)' });
        gsap.to(mesh.position, { y: 0, duration: 0.4 });
        if (d.collider) d.collider.setSensor(false);
      }
    },
    dropsDownCount: () => state.dropsDown.size,
  };
}
