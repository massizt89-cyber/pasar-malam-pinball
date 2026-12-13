// ramps.js — 2 Stall Ramps. Shoot the ball up either ramp mouth and it
// rides an elevated track over the stalls, around the side of the market,
// and drops back into the inlane — scoring all the way and feeding the
// flipper for the next shot.
import * as THREE from 'three';
import { P } from './render.js';
import { gsap } from 'gsap';

export const RAMPS = {
  left: {
    id: 'ramp-left', mouth: { x: -2.95, y: 2.78 },
    path: [[-2.95, 2.78], [-3.55, 3.75], [-3.68, 1.6], [-3.55, -0.7], [-3.23, -2.02]],
    exitVel: { x: 0.4, y: -2.2 }, color: 0x7dff8a,
  },
  right: {
    id: 'ramp-right', mouth: { x: 2.42, y: 2.88 },
    path: [[2.42, 2.88], [2.95, 3.85], [3.02, 1.5], [2.88, -0.7], [2.64, -2.02]],
    exitVel: { x: -0.4, y: -2.2 }, color: 0x37e0ff,
  },
};

export function createRamps(ctx) {
  const { physics, render } = ctx;
  let rides = 0;

  for (const side of ['left', 'right']) {
    const r = RAMPS[side];
    physics.sensor(r.mouth.x, r.mouth.y, 0.4, 0.42, (ball) => {
      if (ball.held || ball.riding) return;
      const v = ball.body.linvel();
      if (v.y < 1.2) return; // must be shot upward into the mouth, not dropped in
      ctx.onHit(r.id, ball);
    });
    // Funnel rails guiding the shot into the mouth.
    const s = side === 'left' ? -1 : 1;
    physics.wall(r.mouth.x + s * 0.62, r.mouth.y - 0.55, r.mouth.x + s * 0.4, r.mouth.y + 0.25, 0.07);
    physics.wall(r.mouth.x - s * 0.62, r.mouth.y - 0.55, r.mouth.x - s * 0.4, r.mouth.y + 0.25, 0.07);

    const curve = new THREE.CatmullRomCurve3(
      r.path.map(([x, y], i) => P(x, y, i === 0 || i === r.path.length - 1 ? 0.35 : 1.28)));
    const mat = new THREE.MeshStandardMaterial({ color: r.color, emissive: r.color,
      emissiveIntensity: 0.5, roughness: 0.3, transparent: true, opacity: 0.8 });
    mat.userData.baseGlow = 0.5;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.21, 10, false), mat);
    tube.castShadow = true;
    render.scene.add(tube);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.25, 8, false),
      new THREE.MeshBasicMaterial({ color: 0xfff6e0, wireframe: true, transparent: true, opacity: 0.16 }));
    render.scene.add(rail);
    // Support posts and a lit arch over the mouth.
    for (const t of [0.22, 0.5, 0.78]) {
      const p = curve.getPoint(t);
      const postMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, p.y, 10),
        new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.8 }));
      postMesh.position.set(p.x, p.y / 2, p.z);
      render.scene.add(postMesh);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 10, 28, Math.PI), mat);
    arch.position.copy(P(r.mouth.x, r.mouth.y, 0.35));
    render.scene.add(arch);
    const plate = render.textPlate(side === 'left' ? 'RAMP ◀' : '▶ RAMP', 1.0, 0.3, '#0d3a2a', '#7dff8a');
    plate.position.copy(P(r.mouth.x, r.mouth.y - 0.62, 0.5));
    plate.rotation.x = -0.55;
    render.scene.add(plate);
    render.registerVisual(r.id, tube, [mat]);
    r.curve = curve;
  }

  return {
    get rides() { return rides; }, set rides(v) { rides = v; },
    // Carry a captured ball along the track, then hand it back to physics
    // at the inlane with a gentle feed toward the flipper.
    ride(ball, side, onDone) {
      const r = RAMPS[side];
      rides += 1;
      ball.riding = true; ball.held = true;
      ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      const proxy = { t: 0 };
      gsap.to(proxy, {
        t: 1, duration: 1.15, ease: 'power1.inOut',
        onUpdate: () => {
          const p = r.curve.getPoint(proxy.t);
          ball.body.setTranslation({ x: p.x, y: -p.z, z: 0 }, true);
          ball.rideHeight = p.y;
        },
        onComplete: () => {
          ball.riding = false; ball.held = false; ball.rideHeight = 0;
          ball.body.setLinvel({ x: r.exitVel.x, y: r.exitVel.y, z: 0 }, true);
          onDone?.();
        },
      });
    },
  };
}
