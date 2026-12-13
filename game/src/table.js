// table.js — the layout of the Pasar Malam table: outer walls and top arch,
// 6 lanes (3 top rollovers, 2 inlanes, the launch lane), slingshots, the
// drain, and the 2 flippers. Every rail the player sees is a wall the ball
// feels; every lane label sits on a sensor that scores.
import * as THREE from 'three';
import { P } from './render.js';

export const LAYOUT = {
  launchX: 3.6,
  plungerY: -5.15,
  flipperL: { x: -1.18, y: -4.62, dir: 1 },
  flipperR: { x: 1.18, y: -4.62, dir: -1 },
  topLanes: [-2.7, -1.35, 0],
};

const railMats = {
  chrome: new THREE.MeshStandardMaterial({ color: 0xdfe8ff, metalness: 0.9, roughness: 0.25 }),
  pink: new THREE.MeshStandardMaterial({ color: 0xff5f9e, emissive: 0xff5f9e, emissiveIntensity: 0.5, roughness: 0.4 }),
  teal: new THREE.MeshStandardMaterial({ color: 0x14b8a6, emissive: 0x14b8a6, emissiveIntensity: 0.45, roughness: 0.4 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xff9a2e, emissiveIntensity: 0.5, roughness: 0.4 }),
};

export function createTable(ctx) {
  const { physics, render } = ctx;
  const group = new THREE.Group();
  render.scene.add(group);

  function rail(x1, y1, x2, y2, mat = railMats.chrome, h = 0.34, thick = 0.09) {
    physics.wall(x1, y1, x2, y2, thick);
    const len = Math.hypot(x2 - x1, y2 - y1);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick * 2), mat);
    mesh.position.copy(P((x1 + x2) / 2, (y1 + y2) / 2, h / 2));
    mesh.rotation.y = Math.atan2(y2 - y1, x2 - x1);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  function post(x, y, r = 0.11, mat = railMats.pink) {
    physics.disc(x, y, r, 0.65);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, 0.42, 18), mat);
    mesh.position.copy(P(x, y, 0.21)); mesh.castShadow = true;
    group.add(mesh);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    cap.position.copy(P(x, y, 0.46)); group.add(cap);
    return mesh;
  }

  // Outer walls and the top arch the launched ball rides around.
  rail(-3.95, -5.85, -3.95, 4.35, railMats.pink, 0.5, 0.11);
  rail(3.95, -5.85, 3.95, 4.9, railMats.pink, 0.5, 0.11);
  const arch = [[-3.95, 4.35], [-3.7, 5.25], [-2.9, 5.72], [-1.6, 5.88], [0, 5.9],
                [1.6, 5.88], [2.9, 5.72], [3.7, 5.35], [3.95, 4.9]];
  for (let i = 0; i < arch.length - 1; i++)
    rail(arch[i][0], arch[i][1], arch[i + 1][0], arch[i + 1][1], railMats.pink, 0.5, 0.11);
  // Launch lane divider; its top ends low so the launched ball spills left
  // across the top lanes, and a deflector keeps playfield balls out.
  rail(3.28, -5.85, 3.28, 3.5, railMats.teal, 0.42, 0.08);
  post(3.28, 3.55, 0.12, railMats.teal);
  rail(3.28, 3.5, 2.5, 4.42, railMats.teal, 0.3, 0.07);

  // Three top rollover lanes with divider rails and scoring sensors.
  for (const dx of [-2.03, -0.68, 0.68]) {
    rail(dx, 4.5, dx, 5.62, railMats.chrome, 0.3, 0.06);
    post(dx, 4.48, 0.09, railMats.amber);
  }
  LAYOUT.topLanes.forEach((x, i) => {
    physics.sensor(x, 5.1, 0.52, 0.5, (ball) => ctx.onHit(`lane-top-${i}`, ball));
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x37e0ff,
      emissive: 0x37e0ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.9 });
    lampMat.userData.baseGlow = 0.5;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 24), lampMat);
    lamp.position.copy(P(x, 4.78, 0.05)); group.add(lamp);
    render.registerVisual(`lane-top-${i}`, lamp, [lampMat]);
  });

  // Lower playfield: inlane/outlane dividers and the funnel guides that
  // deliver the ball to the flippers. Outlane balls fall past the guide
  // ends into the drain — that gap is the price of a wide shot.
  rail(-3.52, -2.15, -3.52, -3.62, railMats.chrome, 0.32, 0.06);
  rail(-2.95, -2.15, -2.95, -3.5, railMats.chrome, 0.32, 0.06);
  rail(2.9, -2.15, 2.9, -3.62, railMats.chrome, 0.32, 0.06);
  rail(2.38, -2.15, 2.38, -3.5, railMats.chrome, 0.32, 0.06);
  for (const [x, y] of [[-3.52, -2.12], [-2.95, -2.12], [2.9, -2.12], [2.38, -2.12],
                        [-3.52, -3.66], [2.9, -3.66]])
    post(x, y, 0.09, railMats.amber);
  rail(-2.62, -3.72, -1.92, -4.32, railMats.teal, 0.36, 0.08);
  rail(2.62, -3.72, 1.92, -4.32, railMats.teal, 0.36, 0.08);
  // Short walls behind the flippers so a saved ball cannot sneak under.
  rail(-3.95, -5.0, -2.35, -5.28, railMats.pink, 0.4, 0.09);
  rail(2.35, -5.28, 3.28, -5.0, railMats.pink, 0.4, 0.09);

  physics.sensor(-3.23, -3.05, 0.26, 0.55, (ball) => ctx.onHit('lane-in-left', ball));
  physics.sensor(2.64, -3.05, 0.24, 0.55, (ball) => ctx.onHit('lane-in-right', ball));
  physics.sensor(-3.74, -3.3, 0.18, 0.7, (ball) => ctx.onHit('lane-out-left', ball));
  physics.sensor(3.1, -3.3, 0.16, 0.7, (ball) => ctx.onHit('lane-out-right', ball));
  physics.sensor(LAYOUT.launchX, 2.4, 0.3, 0.5, (ball) => ctx.onHit('lane-launch', ball));
  physics.sensor(0, -5.6, 3.25, 0.32, (ball) => ctx.onDrain(ball));

  // Slingshots: angled kickers above each flipper that fire the ball away.
  for (const side of [-1, 1]) {
    const id = side < 0 ? 'sling-left' : 'sling-right';
    const col = physics.box(side * 1.92, -3.28, 0.62, 0.13, side * -0.62, 0.4);
    physics.onContact(col, (ball) => ctx.onHit(id, ball));
    const mat = new THREE.MeshStandardMaterial({ color: 0xff5f9e,
      emissive: 0xff2e88, emissiveIntensity: 0.55, roughness: 0.35 });
    mat.userData.baseGlow = 0.55;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 0.3), mat);
    mesh.position.copy(P(side * 1.92, -3.28, 0.2));
    mesh.rotation.y = side * -0.62;
    mesh.castShadow = true; group.add(mesh);
    const plate = render.textPlate('SLING', 0.85, 0.3, '#7a1040', '#ffd9ec');
    plate.position.copy(P(side * 1.92, -3.28, 0.42));
    plate.rotation.x = -Math.PI / 2; plate.rotation.z = side * 0.62;
    group.add(plate);
    render.registerVisual(id, mesh, [mat]);
  }

  // The 2 flippers: physics paddles with painted wooden bats.
  const flippers = [];
  for (const spec of [LAYOUT.flipperL, LAYOUT.flipperR]) {
    const f = physics.flipper(spec.x, spec.y, spec.dir);
    const bat = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd166,
      emissive: 0xff9a2e, emissiveIntensity: 0.35, roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 0.3), mat);
    body.position.x = spec.dir * 0.52; body.castShadow = true; bat.add(body);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), mat);
    tip.position.x = spec.dir * 1.04; tip.castShadow = true; bat.add(tip);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.34, 20),
      new THREE.MeshStandardMaterial({ color: 0x7a2b00, roughness: 0.5 }));
    bat.add(hub);
    bat.position.copy(P(spec.x, spec.y, 0.2));
    group.add(bat);
    f.mesh = bat;
    flippers.push(f);
  }

  // Plunger in the launch lane: a spring the player pulls with SPACE.
  const plunger = new THREE.Group();
  const springMat = new THREE.MeshStandardMaterial({ color: 0xdfe8ff, metalness: 0.9, roughness: 0.3 });
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20), springMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0, i * 0.13);
    plunger.add(ring);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xff2e4d, emissive: 0xff2e4d, emissiveIntensity: 0.5 }));
  knob.position.set(0, 0.05, 0.92); plunger.add(knob);
  plunger.position.copy(P(LAYOUT.launchX, -5.72, 0.22));
  group.add(plunger);
  // Power meter beside the launch lane.
  const meterBg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 2.2),
    new THREE.MeshBasicMaterial({ color: 0x2a1450 }));
  meterBg.position.copy(P(3.28, -4.35, 0.06)); group.add(meterBg);
  const meterMat = new THREE.MeshBasicMaterial({ color: 0x7dff8a });
  const meter = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 1), meterMat);
  meter.position.copy(P(3.28, -5.4, 0.08)); group.add(meter);

  return {
    flippers,
    setPlunger(power) {
      plunger.position.z = -LAYOUT.plungerY + 0.57 + power * 0.55;
      const h = Math.max(0.02, power * 2.1);
      meter.scale.z = h;
      meter.position.z = 5.42 - h / 2;
      meterMat.color.setHSL(0.36 - power * 0.36, 0.95, 0.58);
    },
    syncFlippers() {
      for (const f of flippers) f.mesh.rotation.y = f.angle;
    },
  };
}
