// bumpers.js — 3 Lampion Bumpers. Paper lanterns strung over the top of
// the market: when the ball touches one it kicks back hard, flashes, throws
// sparks, rings a gamelan note and builds the combo multiplier.
import * as THREE from 'three';
import { P } from './render.js';

export const BUMPERS = [
  { x: -1.75, y: 3.15, color: 0xff5f9e, name: 'PINK LAMPION' },
  { x: 0.15, y: 3.72, color: 0xffb84d, name: 'AMBER LAMPION' },
  { x: 1.95, y: 3.02, color: 0x37e0ff, name: 'BLUE LAMPION' },
];

export function createBumpers(ctx) {
  const { physics, render } = ctx;
  BUMPERS.forEach((b, i) => {
    const id = `bumper-${i}`;
    const col = physics.disc(b.x, b.y, 0.44, 1.0);
    physics.onContact(col, (ball) => {
      // Active kick: impulse straight away from the lantern's heart.
      const t = ball.body.translation();
      const dx = t.x - b.x, dy = t.y - b.y;
      const d = Math.max(0.2, Math.hypot(dx, dy));
      ball.body.applyImpulse({ x: dx / d * 0.34, y: dy / d * 0.34 + 0.05, z: 0 }, true);
      ctx.onHit(id, ball);
    });
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: b.color, emissive: b.color,
      emissiveIntensity: 0.75, roughness: 0.35, transparent: true, opacity: 0.96 });
    mat.userData.baseGlow = 0.75;
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 22), mat);
    lantern.scale.y = 0.82; lantern.castShadow = true; group.add(lantern);
    // Ribs around the paper shade.
    for (let r = 0; r < 8; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.016, 6, 36),
        new THREE.MeshBasicMaterial({ color: 0xfff3c8 }));
      rib.rotation.y = r / 8 * Math.PI;
      rib.scale.y = 0.82;
      group.add(rib);
    }
    const capMat = new THREE.MeshStandardMaterial({ color: 0x7a2b00, roughness: 0.5 });
    for (const dy of [-0.42, 0.42]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.12, 18), capMat);
      cap.position.y = dy; group.add(cap);
    }
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 12),
      new THREE.MeshBasicMaterial({ color: 0xffd700 }));
    tassel.position.y = -0.62; tassel.rotation.x = Math.PI; group.add(tassel);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 10), capMat);
    stem.position.y = -0.52; group.add(stem);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 16),
      new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: 0.10,
        blending: THREE.AdditiveBlending, depthWrite: false }));
    group.add(halo);
    group.scale.setScalar(1.18);
    group.position.copy(P(b.x, b.y, 0.62));
    render.scene.add(group);
    render.registerVisual(id, group, [mat]);
  });
}
