// physics.js — the table's body: a Rapier world tilted like a real pinball
// playfield. Balls are heavy, flippers are kinematic paddles that snap up in
// 45 ms, bumpers kick back, and pass-through lanes are Rapier sensors so a
// fast ball can never skip a lane between steps.
import RAPIER from 'rapier';

export const TABLE = { x: 3.95, top: 5.75, bottom: -5.85, ballR: 0.22 };
const quatZ = (a) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });

export async function createPhysics() {
  await RAPIER.init();
  // Gravity along -y is the table slope: the ball always wants the drain.
  const world = new RAPIER.World({ x: 0, y: -7.4, z: 0 });
  world.timestep = 1 / 120;
  const events = new RAPIER.EventQueue(true);
  const sensors = new Map();   // collider handle -> (ball) => void
  const contacts = [];         // { collider, fn, cool } solid things that score
  const balls = new Set();

  function fixedBody(x, y, angle = 0) {
    return world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0).setRotation(quatZ(angle)));
  }

  // A wall segment between two points, as one rotated cuboid.
  function wall(x1, y1, x2, y2, thick = 0.09, rest = 0.35) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const body = fixedBody((x1 + x2) / 2, (y1 + y2) / 2, Math.atan2(dy, dx));
    const col = world.createCollider(
      RAPIER.ColliderDesc.cuboid(len / 2, thick, 0.3).setRestitution(rest).setFriction(0.05), body);
    return col;
  }

  // A round post / bumper body. Restitution 1 makes bumpers lively.
  function disc(x, y, r, rest = 0.6) {
    const body = fixedBody(x, y);
    return world.createCollider(
      RAPIER.ColliderDesc.ball(r).setRestitution(rest).setFriction(0.02), body);
  }

  // A scoring box (stall target, drop target, slingshot face).
  function box(x, y, hx, hy, angle = 0, rest = 0.55) {
    const body = fixedBody(x, y, angle);
    return world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, 0.3).setRestitution(rest).setFriction(0.05), body);
  }

  // A pass-through sensor: lanes, ramp mouths, the drain. The ball keeps
  // every bit of its speed; we only hear that it entered.
  function sensor(x, y, hx, hy, fn, angle = 0) {
    const body = fixedBody(x, y, angle);
    const col = world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, 0.3).setSensor(true)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    sensors.set(col.handle, fn);
    return col;
  }

  // Register a solid collider as a scoring contact with a per-ball cooldown,
  // so one bumper hit is one score, never a machine-gun of repeats.
  function onContact(collider, fn) {
    contacts.push({ collider, fn, cool: new Map() });
  }

  // Balls are pooled, never removed: Rapier's wasm bindings can refuse
  // removeRigidBody with a borrow error after sensor callbacks, which would
  // throw into gameplay on a drain. A drained ball is disabled and parked;
  // the next serve reuses it.
  const ballPool = [];
  function addBall(x, y, vx = 0, vy = 0) {
    const pooled = ballPool.pop();
    if (pooled) {
      pooled.body.setEnabled(true);
      pooled.col.setEnabled(true);
      pooled.body.setTranslation({ x, y, z: 0 }, true);
      pooled.body.setLinvel({ x: vx, y: vy, z: 0 }, true);
      pooled.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      pooled.body.setGravityScale(1, true);
      pooled.held = false; pooled.riding = false; pooled.dead = false;
      pooled.trail.length = 0;
      balls.add(pooled);
      return pooled;
    }
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, 0)
        .setLinvel(vx, vy, 0).setLinearDamping(0.06).setAngularDamping(0.4)
        .enabledTranslations(true, true, false));
    body.enableCcd(true); // fast balls must never tunnel through a rail
    const col = world.createCollider(
      RAPIER.ColliderDesc.ball(TABLE.ballR).setRestitution(0.42)
        .setFriction(0.08).setDensity(2.2)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    const ball = { body, col, id: col.handle, held: false, trail: [] };
    balls.add(ball);
    return ball;
  }

  function removeBall(ball) {
    balls.delete(ball);
    ball.dead = true;
    ball.col.setEnabled(false);
    ball.body.setEnabled(false);
    ball.body.setTranslation({ x: 0, y: -20, z: 0 }, true);
    ballPool.push(ball);
  }

  // One flipper: a kinematic paddle pivoting at (px, py). `dir` +1 extends
  // toward +x (left flipper), -1 toward -x (right flipper). The angle is
  // driven by hand each step so the snap has real angular speed to impart.
  function flipper(px, py, dir) {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.newKinematicPositionBased().setTranslation(px, py, 0));
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.52, 0.11, 0.3)
        .setTranslation(dir * 0.52, 0, 0).setRestitution(0.25).setFriction(0.25), body);
    // Rounded tip so the ball rolls off the end instead of catching a corner.
    world.createCollider(
      RAPIER.ColliderDesc.ball(0.13).setTranslation(dir * 1.02, 0, 0)
        .setRestitution(0.25).setFriction(0.25), body);
    const rest = dir * -0.50;   // tip droops toward the drain
    const up = dir * 0.58;      // tip snapped up toward the stalls
    const f = { body, dir, px, py, angle: rest, rest, up, pressed: false, omega: 0 };
    f.update = (dt) => {
      const target = f.pressed ? up : rest;
      const speed = f.pressed ? 26 : 11;             // rad/s: snap up, fall back
      const before = f.angle;
      const step = Math.sign(target - f.angle) * speed * dt;
      f.angle = Math.abs(step) >= Math.abs(target - f.angle) ? target : f.angle + step;
      f.omega = dt > 0 ? (f.angle - before) / dt : 0;
      body.setNextKinematicRotation(quatZ(f.angle), true);
      body.setNextKinematicTranslation({ x: px, y: py, z: 0 }, true);
    };
    return f;
  }

  let time = 0;
  function step(dt, flippers) {
    time += dt;
    for (const f of flippers) f.update(dt);
    world.step(events);
    // Collect sensor hits first, dispatch after the event queue is drained:
    // handlers remove and create balls, which must never mutate the world
    // while Rapier still holds it borrowed inside drainCollisionEvents.
    const hits = [];
    events.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      for (const ball of balls) {
        if (ball.held) continue;
        if (h1 === ball.id && sensors.has(h2)) hits.push([sensors.get(h2), ball]);
        else if (h2 === ball.id && sensors.has(h1)) hits.push([sensors.get(h1), ball]);
      }
    });
    for (const [fn, ball] of hits) if (balls.has(ball)) fn(ball);
    // Solid scoring contacts, polled: contactPair tells us the ball is
    // touching; the cooldown turns a touch into a single hit.
    for (const c of contacts) {
      for (const ball of balls) {
        if (ball.held) continue;
        if ((c.cool.get(ball.id) ?? -9) > time - 0.16) continue;
        let touching = false;
        world.contactPair(ball.col, c.collider, () => { touching = true; });
        if (touching) { c.cool.set(ball.id, time); c.fn(ball); }
      }
    }
    // Cap runaway speed: the table stays readable, never a blur.
    for (const ball of balls) {
      if (ball.held) continue;
      const v = ball.body.linvel();
      const sp = Math.hypot(v.x, v.y);
      if (sp > 17) ball.body.setLinvel({ x: v.x * 17 / sp, y: v.y * 17 / sp, z: 0 }, true);
    }
  }

  return { world, balls, wall, disc, box, sensor, onContact, addBall, removeBall, flipper, step,
           get time() { return time; } };
}
