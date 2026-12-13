// main.js — Pasar Malam Pinball: 21 Targets, 6 Lanes, 5 Stalls, 3 Missions,
// 3 Multiballs, 1 Golden Stall. This file is the market manager: it wires
// physics, table, bumpers, ramps, targets, combo, crowd, missions and
// multiball together, keeps score, serves balls, and runs the game loop.
import { createPhysics } from './physics.js';
import { createTable, LAYOUT } from './table.js';
import { createBumpers } from './bumpers.js';
import { createRamps } from './ramps.js';
import { createTargets, loadStallModel, STALLS } from './targets.js';
import { createCombo } from './combo.js';
import { createCrowd } from './crowd.js';
import { createMissions } from './missions.js';
import { createMultiball } from './multiball.js';
import { createRender, P } from './render.js';
import { createAudio } from './audio.js';
import { SHOTS, shotFromUrl } from './shots.js';

const $ = (id) => document.getElementById(id);
const physics = await createPhysics();
const render = createRender();
const audio = createAudio();

const state = {
  mode: 'menu', score: 0, best: 0, ball: 1, extraBalls: 0, ballsPlayed: 0,
  skillShots: 0, stallsLitTotal: 0, goldenLit: false,
  waitingLaunch: false, charging: false, power: 0, litLane: 1,
  launchedAt: -99, ballSaveUntil: -99, extraThresholds: [600000, 1500000],
  serveBall: null,
};
try { state.best = Number(localStorage.getItem('pasar-malam-best') || 0); } catch { /* private mode */ }

const combo = createCombo((count, multi) => {
  render.toast(`Combo Dagang x${multi} — ${count} hits in a row!`);
  crowd.cheer(8);
  if (multi >= 10) multiball.start('combo');
});
const crowd = createCrowd(() => {
  state.extraBalls += 1;
  render.toast('The crowd throws an EXTRA BALL!');
  audio.extra();
  refreshPanels();
});
const missions = createMissions(
  (mission) => {
    addScore(mission.bonus, `${mission.name} complete`, { flat: true });
    render.banner('MISSION COMPLETE!', `${mission.name} +${mission.bonus.toLocaleString('en-US')}`);
    audio.mission();
    crowd.cheer(18);
    refreshPanels();
  },
  () => setTimeout(() => multiball.start('mission'), 900),
);

const ctx = {
  physics, render, audio, crowd,
  onHit, onDrain,
  addScore: (base, label) => addScore(base, label, { flat: true }),
  banner: (a, b) => render.banner(a, b),
  toast: (t) => render.toast(t),
  burst: (x, y, c, p) => render.burst(x, y, c, p),
  refreshPanels,
  launchExtraBall: (x, y, vx, vy) => physics.addBall(x, y, vx, vy),
};
const table = createTable(ctx);
createBumpers(ctx);
const ramps = createRamps(ctx);
await loadStallModel();
const targets = createTargets(ctx);
const multiball = createMultiball(ctx);
// A floor for the plunger lane so the served ball rests on the spring.
physics.wall(3.24, -5.38, 3.98, -5.38, 0.09, 0.1);

function addScore(base, label, { flat = false } = {}) {
  const multi = flat ? 1 : combo.multiplier();
  const crowdBonus = flat ? 0 : crowd.bonusRate();
  const points = Math.round(base * multi * (1 + crowdBonus));
  state.score += points;
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem('pasar-malam-best', String(state.best)); } catch { /* ignore */ }
  }
  while (state.extraThresholds.length && state.score >= state.extraThresholds[0]) {
    state.extraThresholds.shift();
    state.extraBalls += 1;
    render.toast('EXTRA BALL earned!');
    audio.extra();
  }
  if (label) render.toast(`${label} +${points.toLocaleString('en-US')}${multi > 1 ? ` (x${multi})` : ''}`);
  updateHUD();
  return points;
}

function updateHUD() {
  render.updateHUD({
    score: state.score, best: state.best, ball: state.ball, extraBalls: state.extraBalls,
    multiplier: combo.multiplier(), crowdBonus: crowd.bonusRate(),
    comboCount: combo.count, comboFraction: combo.fraction(),
    crowdLevel: crowd.level, crowdMood: crowd.mood(), skillShots: state.skillShots,
  });
}
function refreshPanels() {
  render.refreshPanels({
    stalls: STALLS.map((s) => ({ name: s.name, lit: targets.state.lit.has(s.id) })),
    goldenLit: state.goldenLit,
    mission: missions.current(), missionIndex: missions.index,
    missionStep: missions.step, missionsDone: missions.done,
    mbEarned: multiball.earned,
  });
  updateHUD();
}

function serveBall() {
  state.serveBall = physics.addBall(LAYOUT.launchX, LAYOUT.plungerY + 0.05);
  state.waitingLaunch = true;
  state.power = 0;
  state.litLane = Math.floor(Math.random() * 3);
  table.setPlunger(0);
  render.toast(`Ball ${state.ball} — skill shot: LANE ${state.litLane + 1}. Hold SPACE!`);
  refreshPanels();
}

function launch(power) {
  if (!state.waitingLaunch || !state.serveBall) return;
  const ball = state.serveBall;
  ball.body.setLinvel({ x: 0, y: 9.2 + power * 7.6, z: 0 }, true);
  state.waitingLaunch = false;
  state.charging = false;
  state.launchedAt = physics.time;
  state.ballSaveUntil = physics.time + 12;
  state.ballsPlayed += 1;
  audio.launch(power);
  table.setPlunger(0);
}

function onDrain(ball) {
  if (ball.riding || !physics.balls.has(ball)) return;
  const wasServe = ball === state.serveBall;
  physics.removeBall(ball);
  if (state.mode === 'menu') { serveBall(); launch(0.78); return; }
  if (state.mode !== 'playing') return;
  audio.drain();
  if (physics.balls.size >= 1) {           // multiball: play on
    multiball.ballDrained(physics.balls.size);
    render.toast(`${physics.balls.size} ball${physics.balls.size > 1 ? 's' : ''} still flying`);
    return;
  }
  combo.break();
  if (physics.time < state.ballSaveUntil && wasServe) {
    render.banner('BALL SAVED!', 'The market gives it back');
    audio.extra();
    serveBall();
    return;
  }
  if (state.extraBalls > 0) {
    state.extraBalls -= 1;
    render.banner('EXTRA BALL!', 'The night is not over');
    serveBall();
    return;
  }
  state.ball += 1;
  if (state.ball > 3) return gameOver();
  render.toast(`Ball ${state.ball} — ${4 - state.ball} to go`);
  serveBall();
}

function onHit(id, ball) {
  if (id.startsWith('sling')) {
    const side = id === 'sling-left' ? 1 : -1;
    ball.body.applyImpulse({ x: side * 0.42, y: 0.3, z: 0 }, true);
    render.flash(id); audio.sling();
    if (state.mode === 'playing') { combo.hit(); addScore(1000, 'Slingshot'); }
    return;
  }
  if (state.mode !== 'playing') return;
  const t = ball.body.translation();
  combo.hit();
  crowd.cheer(2.2);
  missions.hit(id);

  if (id.startsWith('bumper-')) {
    const i = Number(id.slice(-1));
    render.flash(id, 1.22); render.burst(t.x, t.y, 0xffc46b, 1);
    audio.bumper(i);
    addScore(5000, 'Lampion Bumper');
  } else if (id.startsWith('stall-')) {
    const stall = STALLS.find((s) => s.id === id);
    const newly = targets.lightStall(id);
    render.flash(id, 1.25); render.burst(t.x, t.y, stall.color, 1.3);
    audio.stall(); crowd.cheer(6);
    if (newly) {
      state.stallsLitTotal += 1;
      addScore(20000, `${stall.name} stall lit (${targets.litCount()}/5)`);
      if (targets.allLit()) {
        state.goldenLit = true;
        render.setGlow('golden', true);
        refreshPanels();
        setTimeout(() => multiball.start('stall'), 650);
      }
    } else {
      addScore(12000, `${stall.name} stall`);
    }
    refreshPanels();
  } else if (id === 'golden') {
    render.flash(id, 1.3);
    if (state.goldenLit) {
      addScore(250000, null, { flat: true });
      multiball.jackpot();
      state.goldenLit = false;
      targets.resetStalls();
      refreshPanels();
    } else {
      render.burst(t.x, t.y, 0xffd700, 0.8);
      audio.target();
      addScore(15000, 'Golden Stall (light all 5 stalls!)');
    }
  } else if (id.startsWith('drop-')) {
    if (targets.dropTarget(id)) {
      render.flash(id); audio.drop(); crowd.cheer(4);
      addScore(15000, `Lantern drop target (${targets.dropsDownCount()}/3)`);
      if (targets.dropsDownCount() >= 3) {
        addScore(75000, 'All lanterns down', { flat: true });
        render.banner('LANTERNS DOWN!', '+75,000 — targets reset');
        setTimeout(() => targets.resetDrops(), 1400);
      }
    }
  } else if (id.startsWith('ramp-')) {
    const side = id === 'ramp-left' ? 'left' : 'right';
    render.flash(id, 1.05); audio.ramp(); crowd.cheer(7);
    addScore(20000, `${side === 'left' ? 'Left' : 'Right'} Stall Ramp`);
    ramps.ride(ball, side, () => render.toast('Ramp feeds the inlane — shoot again!'));
    if (ramps.rides % 3 === 0) addScore(50000, 'Ramp trader bonus', { flat: true });
  } else if (id.startsWith('lane-top-')) {
    const lane = Number(id.slice(-1));
    render.flash(id, 1.3); audio.lane();
    const skill = physics.time - state.launchedAt < 6 && lane === state.litLane;
    if (skill) {
      state.skillShots += 1;
      addScore(50000, null, { flat: true });
      render.banner('SKILL SHOT!', `Lane ${lane + 1} +50,000`);
      audio.skill(); crowd.cheer(12);
    } else {
      addScore(10000, `Top lane ${lane + 1}`);
    }
  } else if (id.startsWith('lane-in-')) {
    audio.lane(); crowd.cheer(3);
    addScore(7500, 'Inlane');
  } else if (id.startsWith('lane-out-')) {
    audio.target();
    addScore(15000, 'Outlane — danger!');
  } else if (id === 'lane-launch') {
    // Passing the launch sensor arms nothing; it proves the shot left.
  }
  updateHUD();
}

function resetGame() {
  for (const ball of [...physics.balls]) physics.removeBall(ball);
  state.score = 0; state.ball = 1; state.extraBalls = 0; state.ballsPlayed = 0;
  state.skillShots = 0; state.stallsLitTotal = 0; state.goldenLit = false;
  state.extraThresholds = [600000, 1500000];
  combo.break(); combo.best = 0;
  crowd.level = 18; crowd.peak = 18;
  missions.reset();
  multiball.active = false; multiball.count = 0; multiball.jackpots = 0;
  multiball.earned = { stall: false, mission: false, combo: false };
  targets.resetStalls(); targets.resetDrops();
}

function startGame() {
  audio.unlock();
  resetGame();
  state.mode = 'playing';
  $('overlay').classList.add('hidden');
  render.introCamera();
  render.banner('PASAR MALAM!', 'Light the 5 stalls — wake the Golden Stall');
  serveBall();
  refreshPanels();
}

function gameOver() {
  state.mode = 'over';
  $('finalScore').textContent = state.score.toLocaleString('en-US');
  const rows = [
    ['Best combo', `${combo.best} hits (x${Math.min(10, 1 + Math.floor(combo.best / 2))})`],
    ['Missions complete', `${missions.done} / 3`],
    ['Stalls lit', state.stallsLitTotal],
    ['Multiballs', multiball.count],
    ['Golden jackpots', multiball.jackpots],
    ['Ramp rides', ramps.rides],
    ['Skill shots', state.skillShots],
    ['Balls played', state.ballsPlayed],
    ['Crowd peak', `${Math.round(crowd.peak)} / 100`],
    ['High score', state.best.toLocaleString('en-US')],
  ];
  $('finalStats').innerHTML = rows.map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  $('startCard').classList.add('hidden');
  $('endCard').classList.remove('hidden');
  $('overlay').classList.remove('hidden');
  audio.mission();
}

// ---- input: keyboard, mouse, touch ----
const flip = (side, pressed) => {
  const f = table.flippers[side === 'left' ? 0 : 1];
  if (f.pressed !== pressed) { f.pressed = pressed; if (pressed) audio.flipper(); }
};
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'z' || e.key === 'ArrowLeft') flip('left', true);
  else if (k === '/' || e.key === 'ArrowRight' || k === 'shift') flip('right', true);
  else if (k === ' ') {
    e.preventDefault();
    if (state.mode === 'menu' || state.mode === 'over') startGame();
    else if (state.waitingLaunch) state.charging = true;
  } else if (k === 'a' || k === 'd') {
    const dir = k === 'a' ? -1 : 1;
    for (const ball of physics.balls)
      if (!ball.held) ball.body.applyImpulse({ x: dir * 0.16, y: 0.05, z: 0 }, true);
    render.toast(dir < 0 ? 'Nudge left!' : 'Nudge right!');
  } else if (k === 'm') {
    render.toast(audio.toggle() ? 'Sound off' : 'Sound on');
  } else if (k === 'enter' && state.mode !== 'playing') startGame();
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'z' || e.key === 'ArrowLeft') flip('left', false);
  else if (k === '/' || e.key === 'ArrowRight' || k === 'shift') flip('right', false);
  else if (k === ' ' && state.charging) launch(state.power);
});
addEventListener('pointerdown', (e) => {
  if (state.mode !== 'playing') return;
  if (state.waitingLaunch) { state.charging = true; return; }
  flip(e.clientX < innerWidth / 2 ? 'left' : 'right', true);
});
addEventListener('pointerup', (e) => {
  if (state.charging) { launch(state.power); return; }
  flip(e.clientX < innerWidth / 2 ? 'left' : 'right', false);
});
$('startBtn').addEventListener('click', startGame);
$('againBtn').addEventListener('click', startGame);

// ---- screenshot staging ----
function applyShot(name) {
  const s = SHOTS[name];
  resetGame();
  state.mode = 'shot';
  state.score = s.score; state.best = Math.max(state.best, s.score); state.ball = s.ball; state.skillShots = s.skillShots;
  combo.count = s.combo; combo.best = Math.max(s.combo, 12); combo.timer = 3;
  crowd.level = s.crowd; crowd.peak = Math.max(s.crowd, 90);
  missions.index = s.missionIndex; missions.step = s.missionStep;
  missions.done = s.missionsDone ?? s.missionIndex;
  for (const id of s.stallsLit) targets.lightStall(id);
  state.stallsLitTotal = s.stats?.stallsLit ?? s.stallsLit.length;
  state.goldenLit = targets.allLit();
  if (state.goldenLit) render.setGlow('golden', true);
  if (s.multiball) { multiball.active = true; multiball.earned[s.multiball] = true; multiball.count = 1; }
  for (const b of s.balls) {
    const ball = physics.addBall(b.x, b.y, b.vx * 0.32, b.vy * 0.32);
    ball.held = true;
    ball.body.setGravityScale(0, true);
    // Pre-seed the motion trail so the still frame shows the ball's path.
    ball.trailSeed = Array.from({ length: 16 }, (_, i) => {
      const back = i * 0.09;
      return P(b.x - b.vx * back * 0.32, b.y - b.vy * back * 0.32, 0.24);
    });
  }
  if (s.flipper) {
    const f = table.flippers[s.flipper === 'left' ? 0 : 1];
    f.pressed = true; f.angle = f.up;
  }
  if (name === 'end') {
    state.ballsPlayed = s.stats.ballsPlayed;
    multiball.count = s.stats.multiballs; multiball.jackpots = s.stats.jackpots;
    combo.best = s.stats.bestCombo; crowd.peak = s.stats.crowdPeak; ramps.rides = s.stats.ramps;
    gameOver();
    state.mode = 'shot';
  } else {
    $('overlay').classList.add('hidden');
  }
  refreshPanels();
  render.snapScore(s.score);
  if (s.banner) render.banner(s.banner[0], s.banner[1]);
  if (s.toast) render.toast(s.toast);
}

// ---- main loop: fixed-step physics, free-running render ----
let last = performance.now(), acc = 0, hudTimer = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.charging && state.waitingLaunch) {
    state.power = Math.min(1, state.power + dt * 0.85);
    table.setPlunger(state.power);
  }
  acc += dt;
  const stepDt = 1 / 120;
  let guard = 0;
  while (acc >= stepDt && guard++ < 24) {
    physics.step(stepDt, table.flippers);
    acc -= stepDt;
  }
  if (guard >= 24) acc = 0;
  table.syncFlippers();
  render.syncBalls(physics.balls);
  if (state.mode === 'playing' || state.mode === 'menu') {
    combo.update(dt);
    crowd.update(dt);
    // A weak launch that falls back into the lane can be shot again.
    if (state.mode === 'playing' && !state.waitingLaunch && state.serveBall
        && physics.balls.has(state.serveBall)) {
      const t = state.serveBall.body.translation();
      const v = state.serveBall.body.linvel();
      if (t.x > 3.3 && t.y < -4.55 && Math.abs(v.y) < 1.4 && physics.balls.size === 1) {
        state.waitingLaunch = true; state.power = 0;
        render.toast('Too soft — launch again!');
      }
    }
    if (state.mode === 'menu') {
      // Attract mode: the table plays itself behind the title card.
      for (const ball of physics.balls) {
        const t = ball.body.translation();
        if (t.y < -3.9) flip(t.x < 0 ? 'left' : 'right', true);
        else if (t.y > -2.6) { flip('left', false); flip('right', false); }
      }
    }
  }
  hudTimer += dt;
  if (hudTimer > 0.2) { hudTimer = 0; updateHUD(); }
  render.frame(dt, crowd.level);
}

// Probe surface for playtesting: drive the real game, read real state.
window.__PINBALL__ = {
  state, combo, crowd, missions, multiball, targets, ramps, physics,
  start: startGame,
  launch: (p = 0.8) => launch(p),
  flip,
  drain: (ball) => onDrain(ball),
  hit: (id) => { const b = [...physics.balls][0]; if (b) onHit(id, b); },
  snapshot: () => ({
    mode: state.mode, score: state.score, ball: state.ball,
    balls: physics.balls.size, waitingLaunch: state.waitingLaunch,
    stallsLit: targets.litCount(), goldenLit: state.goldenLit,
    missionsDone: missions.done, multiballActive: multiball.active,
    combo: combo.count, crowd: Math.round(crowd.level),
    positions: [...physics.balls].map((b) => {
      try {
        const t = b.body.translation();
        return [Math.round(t.x * 100) / 100, Math.round(t.y * 100) / 100];
      } catch { return [0, 0]; }
    }),
  }),
};

const shot = shotFromUrl();
if (shot) applyShot(shot);
else { serveBall(); launch(0.8); refreshPanels(); }
window.__READY__ = true;
requestAnimationFrame(loop);
