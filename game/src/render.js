// render.js — the painted night market. A Three.js table seen from the
// player's end: canvas-painted playfield art, 3D lampion bumpers and food
// stalls, string lights, a ferris wheel turning behind the top lanes, and
// the HUD panels that show score, combo, crowd, stalls and missions.
// GSAP drives banners and score counting; three.quarks throws the sparks.
import * as THREE from 'three';
import { gsap } from 'gsap';
import {
  BatchedRenderer, ParticleSystem, PointEmitter, ConstantValue, IntervalValue,
  ConstantColor, ColorOverLife, SizeOverLife, ApplyForce, Gradient, PiecewiseBezier, Bezier,
} from 'three.quarks';

// Physics (x, y) -> three (x, height, -y): the top of the table is far away.
export const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const fmt = (n) => Math.round(n).toLocaleString('en-US');

function playfieldTexture() {
  const W = 1024, H = 1488;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const X = (x) => (x + 4.2) / 8.4 * W;
  const Y = (y) => (6.1 - y) / 12.2 * H;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2a1052'); grad.addColorStop(0.45, '#173a5e');
  grad.addColorStop(0.8, '#0d4a44'); grad.addColorStop(1, '#123524');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // Batik dot field.
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(255,${180 + Math.random() * 60},90,${0.05 + Math.random() * 0.13})`;
    g.beginPath(); g.arc(Math.random() * W, Math.random() * H, 1.5 + Math.random() * 3, 0, 7); g.fill();
  }
  // The market street running up the middle.
  g.fillStyle = 'rgba(255,214,140,0.13)';
  g.beginPath();
  g.moveTo(X(-1.15), Y(-5.9)); g.lineTo(X(-0.75), Y(5.9)); g.lineTo(X(0.95), Y(5.9)); g.lineTo(X(1.25), Y(-5.9));
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,233,168,0.5)'; g.lineWidth = 4; g.setLineDash([26, 22]);
  g.beginPath(); g.moveTo(X(0.08), Y(-5.9)); g.lineTo(X(0.1), Y(5.9)); g.stroke(); g.setLineDash([]);
  const label = (text, x, y, size, color = '#ffe9a8', angle = 0) => {
    g.save(); g.translate(X(x), Y(y)); g.rotate(angle);
    g.font = `900 ${size}px Trebuchet MS, sans-serif`; g.textAlign = 'center';
    g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 6; g.fillStyle = color;
    g.fillText(text, 0, 0); g.restore();
  };
  const arrow = (x1, y1, x2, y2, color) => {
    g.strokeStyle = color; g.lineWidth = 11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.stroke();
    const a = Math.atan2(Y(y2) - Y(y1), X(x2) - X(x1));
    g.fillStyle = color; g.beginPath();
    g.moveTo(X(x2) + Math.cos(a) * 26, Y(y2) + Math.sin(a) * 26);
    g.lineTo(X(x2) + Math.cos(a + 2.5) * 24, Y(y2) + Math.sin(a + 2.5) * 24);
    g.lineTo(X(y2) * 0 + X(x2) + Math.cos(a - 2.5) * 24, Y(y2) + Math.sin(a - 2.5) * 24);
    g.closePath(); g.fill();
  };
  // Lane art: three top lanes, two inlanes, the launch lane.
  for (const [x, t] of [[-2.7, 'LANE 1'], [-1.35, 'LANE 2'], [0, 'LANE 3']]) {
    g.fillStyle = 'rgba(80,220,255,0.20)'; g.fillRect(X(x - 0.55), Y(5.65), X(x + 0.55) - X(x - 0.55), Y(4.55) - Y(5.65));
    label(t, x, 4.98, 32, '#aef3ff');
    label('10,000', x, 4.64, 25, '#ffffff');
  }
  label('INLANE', -3.18, -2.55, 30, '#aef3ff', Math.PI / 2);
  label('INLANE', 2.72, -2.55, 30, '#aef3ff', -Math.PI / 2);
  label('OUT', -3.72, -3.6, 28, '#ff9db1', Math.PI / 2);
  label('LAUNCH', 3.6, 0.4, 34, '#ffe9a8', -Math.PI / 2);
  label('SKILL SHOT', 3.6, 3.1, 25, '#7dff8a', -Math.PI / 2);
  // Ramp arrows.
  arrow(-2.15, 1.55, -2.95, 2.75, 'rgba(125,255,138,0.85)');
  arrow(1.95, 1.65, 2.6, 2.8, 'rgba(125,255,138,0.85)');
  label('STALL RAMP', -2.62, 1.28, 29, '#7dff8a', 0.5);
  label('STALL RAMP', 2.35, 1.38, 29, '#7dff8a', -0.5);
  // Stall names beside their booths.
  label('SATE', -2.72, 1.62, 40, '#ffb84d');
  label('BAKSO', 2.08, 1.78, 38, '#ffb84d');
  label('ES CAMPUR', -2.35, -1.35, 30, '#8be9ff');
  label('JAGUNG', 1.95, -1.3, 32, '#ffe95e');
  label('KOPI', 0.95, 1.05, 38, '#ffb84d');
  label('LAMPION BUMPERS', 0.05, 2.18, 27, '#ffd9ec');
  label('DROP TARGETS', -1.62, 0.42, 28, '#ffd9ec');
  // The Golden Stall medallion in the centre.
  const gx = X(-0.15), gy = Y(0.35);
  const rg = g.createRadialGradient(gx, gy, 8, gx, gy, 118);
  rg.addColorStop(0, 'rgba(255,246,176,0.75)'); rg.addColorStop(0.55, 'rgba(255,190,40,0.38)');
  rg.addColorStop(1, 'rgba(255,140,0,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(gx, gy, 118, 0, 7); g.fill();
  g.strokeStyle = '#ffd700'; g.lineWidth = 7;
  g.beginPath(); g.arc(gx, gy, 86, 0, 7); g.stroke();
  label('GOLDEN', -0.15, 0.52, 37, '#5a2c00');
  label('STALL', -0.15, 0.16, 37, '#5a2c00');
  // Starburst medallion + trader arrows filling the lower street.
  g.save(); g.translate(X(0), Y(-2.35));
  for (let i = 0; i < 16; i++) {
    g.rotate(Math.PI / 8);
    g.fillStyle = i % 2 ? 'rgba(255,95,158,0.09)' : 'rgba(255,184,77,0.09)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(150, -26); g.lineTo(150, 26); g.closePath(); g.fill();
  }
  g.restore();
  arrow(-1.5, -3.1, -2.3, -1.7, 'rgba(55,224,255,0.75)');
  arrow(1.5, -3.1, 2.3, -1.7, 'rgba(55,224,255,0.75)');
  label('DRAIN', 0, -5.62, 34, '#ff9db1');

  // Batik rings + shot-value labels so every lit shot reads at a glance.
  for (let i = 0; i < 26; i++) {
    const rx = (Math.random() - 0.5) * 7.4, ry = (Math.random() - 0.5) * 11;
    g.strokeStyle = `rgba(255,209,102,${0.05 + Math.random() * 0.06})`; g.lineWidth = 3;
    g.beginPath(); g.arc(X(rx), Y(ry), 26 + Math.random() * 46, 0, 7); g.stroke();
    g.beginPath(); g.arc(X(rx), Y(ry), 12 + Math.random() * 20, 0, 7); g.stroke();
  }
  label('20,000', -2.72, 1.24, 26, '#ffffff');
  label('20,000', 2.08, 1.40, 26, '#ffffff');
  label('20,000', -2.55, -0.98, 26, '#ffffff');
  label('20,000', 2.02, -0.88, 26, '#ffffff');
  label('20,000', 0.95, 0.72, 26, '#ffffff');
  label('SKILL 50,000', 0, 4.42, 26, '#7dff8a');
  for (let i = 0; i < 5; i++) {
    g.strokeStyle = 'rgba(255,95,140,0.55)'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(X(-0.85 + i * 0.42), Y(-4.95));
    g.lineTo(X(-0.64 + i * 0.42), Y(-5.3));
    g.lineTo(X(-0.43 + i * 0.42), Y(-4.95));
    g.stroke();
  }

  // Lower street: brighter pavement, painted tent rows, lantern dots.
  const lg = g.createLinearGradient(0, Y(-1.2), 0, H);
  lg.addColorStop(0, 'rgba(255,190,90,0.00)'); lg.addColorStop(1, 'rgba(255,190,90,0.20)');
  g.fillStyle = lg; g.fillRect(0, Y(-1.2), W, H - Y(-1.2));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const tx = side * 3.35, ty = -1.7 - i * 1.05;
      g.fillStyle = ['rgba(255,95,158,0.30)','rgba(255,209,102,0.30)','rgba(55,224,255,0.28)','rgba(125,255,138,0.28)'][i];
      g.beginPath();
      g.moveTo(X(tx - 0.55), Y(ty - 0.42)); g.lineTo(X(tx), Y(ty + 0.45)); g.lineTo(X(tx + 0.55), Y(ty - 0.42));
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(20,8,40,0.45)';
      g.fillRect(X(tx - 0.4), Y(ty - 0.42), X(tx + 0.4) - X(tx - 0.4), Y(ty - 0.85) - Y(ty - 0.42));
    }
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255,${200 + Math.random() * 55},120,${0.25 + Math.random() * 0.4})`;
    g.beginPath(); g.arc(X((Math.random() - 0.5) * 6.4), Y(-1.4 - Math.random() * 4.2), 3 + Math.random() * 4, 0, 7); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function textPlate(text, w, h, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.font = `900 ${Math.min(120, c.height * 0.62)}px Trebuchet MS, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: false }));
  return mesh;
}

export function createRender() {
  const stage = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0620);
  scene.fog = new THREE.Fog(0x0b0620, 26, 46);
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 90);
  const CAM_HOME = new THREE.Vector3(0, 11.3, 12.1);
  camera.position.copy(CAM_HOME);
  camera.lookAt(0, 0, 0.45);

  scene.add(new THREE.AmbientLight(0xffe2b8, 0.85));
  const key = new THREE.DirectionalLight(0xfff1d6, 2.6);
  key.position.set(5, 14, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -8; key.shadow.camera.right = 8;
  key.shadow.camera.top = 9; key.shadow.camera.bottom = -9;
  scene.add(key);
  const glowA = new THREE.PointLight(0xff8c3a, 34, 22); glowA.position.set(-5, 4, -4); scene.add(glowA);
  const glowB = new THREE.PointLight(0x37c8ff, 20, 22); glowB.position.set(5, 4, 3); scene.add(glowB);
  // Rim + fill so edges catch light instead of reading flat.
  const rim = new THREE.DirectionalLight(0xff9ad5, 1.1);
  rim.position.set(-4, 7, -10); scene.add(rim);
  const fill = new THREE.DirectionalLight(0x9ad5ff, 0.45);
  fill.position.set(-7, 5, 8); scene.add(fill);

  // Playfield slab + painted art.
  const slab = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.5, 12.9),
    new THREE.MeshStandardMaterial({ color: 0x3a1454, roughness: 0.6 }));
  slab.position.y = -0.27; slab.receiveShadow = true; scene.add(slab);
  const field = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 12.2),
    new THREE.MeshPhysicalMaterial({ map: playfieldTexture(), roughness: 0.38, metalness: 0.05,
      clearcoat: 0.65, clearcoatRoughness: 0.25 }));
  field.rotation.x = -Math.PI / 2; field.position.y = 0.005; field.receiveShadow = true;
  scene.add(field);
  // Cabinet rails with a neon trim.
  const railMat = new THREE.MeshStandardMaterial({ color: 0x5b1e6e, roughness: 0.45 });
  const trimMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  for (const [x, z, w, d] of [[-4.32, 0, 0.28, 12.9], [4.32, 0, 0.28, 12.9], [0, -6.32, 8.9, 0.28], [0, 6.32, 8.9, 0.28]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d), railMat);
    rail.position.set(x, 0.14, z); rail.castShadow = true; scene.add(rail);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w === 0.28 ? 0.1 : w, 0.07, d === 0.28 ? 0.1 : d), trimMat);
    trim.position.set(x, 0.44, z); scene.add(trim);
  }

  // Night sky, stars, ferris wheel and market tents behind the table.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(70, 30),
    new THREE.MeshBasicMaterial({ color: 0x120838 }));
  sky.position.set(0, 9, -24); scene.add(sky);
  {
    const n = 700, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 64;
      pos[i * 3 + 1] = Math.random() * 22;
      pos[i * 3 + 2] = -23 + Math.random() * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff3c8, size: 0.09 })));
    const moon = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0xfff3c8 }));
    moon.position.set(-11, 13.5, -23.5); scene.add(moon);
  }
  const wheel = new THREE.Group();
  {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.09, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0xff7ac2 }));
    wheel.add(rim);
    const rim2 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.06, 10, 56),
      new THREE.MeshBasicMaterial({ color: 0x37e0ff }));
    wheel.add(rim2);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.4),
        new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
      spoke.position.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0);
      spoke.rotation.z = a + Math.PI / 2; wheel.add(spoke);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.4),
        new THREE.MeshStandardMaterial({ color: [0xff5f9e, 0xffb84d, 0x37e0ff, 0x7dff8a][i % 4],
          emissive: [0xff5f9e, 0xffb84d, 0x37e0ff, 0x7dff8a][i % 4], emissiveIntensity: 0.55 }));
      cab.position.set(Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0); wheel.add(cab);
    }
    wheel.position.set(9.5, 6.4, -17);
    scene.add(wheel);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.4),
        new THREE.MeshStandardMaterial({ color: 0x2a1450 }));
      leg.position.set(9.5 + sx * 1.7, 2.6, -17); leg.rotation.z = sx * 0.24; scene.add(leg);
    }
  }

  // Festival flags + a neon arch over the drain: depth cues down the table.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -4.6 + i * 1.85;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.7, 8),
        new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.7 }));
      pole.position.set(side * 4.3, 0.85, z); pole.castShadow = true; scene.add(pole);
      const flagColor = [0xff5f9e, 0xffd166, 0x37e0ff, 0x7dff8a][i % 4];
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 3),
        new THREE.MeshStandardMaterial({ color: flagColor, emissive: flagColor,
          emissiveIntensity: 0.35, roughness: 0.5, flatShading: true, transparent: true, opacity: 0.55 }));
      flag.position.set(side * 4.3, 1.3, z);
      flag.rotation.z = side * Math.PI / 2;
      flag.castShadow = true; scene.add(flag);
    }
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.09, 12, 40, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xff5f9e }));
  arch.position.set(0, 0.15, 5.55); scene.add(arch);
  const arch2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 12, 40, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  arch2.position.set(0, 0.15, 5.55); scene.add(arch2);

  // String lights sagging over the table.
  const bulbMats = [];
  for (let row = 0; row < 4; row++) {
    const z = -5.4 + row * 3.4;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, x = -5.6 + t * 11.2;
      const y = 3.1 - Math.sin(t * Math.PI) * 0.85;
      const color = [0xffd166, 0xff5f9e, 0x37e0ff, 0x7dff8a][(i + row) % 4];
      const mat = new THREE.MeshBasicMaterial({ color });
      bulbMats.push(mat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mat);
      bulb.position.set(x, y, z); scene.add(bulb);
    }
  }
  // Crowd silhouettes along both sides: heads that bob when the crowd roars.
  const crowdHeads = [];
  const headMat = new THREE.MeshStandardMaterial({ color: 0x1c0f38, roughness: 0.9 });
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21 + Math.random() * 0.07, 12, 10), headMat);
    head.position.set(side * (5.5 + Math.random() * 1.1), 0.55 + Math.random() * 0.5, -5.6 + Math.random() * 11.4);
    head.userData.phase = Math.random() * 7;
    head.userData.baseY = head.position.y;
    scene.add(head); crowdHeads.push(head);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.75, 10), headMat);
    body.position.set(head.position.x, head.position.y - 0.55, head.position.z);
    scene.add(body);
  }

  // Spark bursts (three.quarks): one system, moved to each hit.
  const batch = new BatchedRenderer(); scene.add(batch);
  const sparkTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,220,150,0.7)');
    gr.addColorStop(1, 'rgba(255,180,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const sparks = new ParticleSystem({
    duration: 1.1, looping: false, prewarm: false,
    startLife: new IntervalValue(0.35, 0.8),
    startSpeed: new IntervalValue(1.6, 3.6),
    startSize: new IntervalValue(0.1, 0.24),
    startColor: new ConstantColor(new THREE.Vector4(1, 0.8, 0.3, 1)),
    emissionOverTime: new ConstantValue(0),
    emissionBursts: [{ time: 0, count: new ConstantValue(90), cycle: 1, interval: 0.01, probability: 1 }],
    shape: new PointEmitter(),
    material: new THREE.MeshBasicMaterial({ map: sparkTex, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false }),
    renderMode: 0,
    behaviors: [
      new ApplyForce(new THREE.Vector3(0, -3.4, 0), new ConstantValue(1)),
      new ColorOverLife(new Gradient(
        [[new THREE.Vector3(1, 0.85, 0.3), 0], [new THREE.Vector3(1, 0.4, 0.1), 0.6], [new THREE.Vector3(0.6, 0.1, 0.05), 1]],
        [[1, 0], [0.9, 0.5], [0, 1]])),
      new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 0.9, 0.45, 0.05), 0]])),
    ],
  });
  batch.addSystem(sparks);
  scene.add(sparks.emitter);
  sparks.emitter.visible = false;

  const visuals = new Map(); // feature id -> { mats:[], group }
  function registerVisual(id, group, mats) { visuals.set(id, { group, mats }); }
  function flash(id, scale = 1.16) {
    const v = visuals.get(id); if (!v) return;
    for (const m of v.mats) {
      if (!('emissiveIntensity' in m)) continue;
      gsap.killTweensOf(m);
      m.emissiveIntensity = 2.6;
      gsap.to(m, { emissiveIntensity: m.userData.baseGlow ?? 0.55, duration: 0.65, ease: 'power2.out' });
    }
    if (v.group) {
      gsap.killTweensOf(v.group.scale);
      v.group.scale.setScalar(scale);
      gsap.to(v.group.scale, { x: 1, y: 1, z: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
    }
  }
  function setGlow(id, on) {
    const v = visuals.get(id); if (!v) return;
    for (const m of v.mats) {
      if (!('emissiveIntensity' in m)) continue;
      m.userData.baseGlow = on ? 1.5 : 0.35;
      gsap.to(m, { emissiveIntensity: m.userData.baseGlow, duration: 0.4 });
    }
  }
  function burst(x, y, color = 0xffd166, power = 1) {
    sparks.emitter.position.copy(P(x, y, 0.55));
    sparks.emitter.visible = true;
    sparks.startColor = new ConstantColor(new THREE.Vector4(
      ((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, 1));
    sparks.emissionBursts[0].count = new ConstantValue(Math.round(22 * power));
    sparks.restart();
  }

  // Ball meshes + trails, created on demand.
  const ballMeshes = new Map();
  function syncBalls(balls) {
    const seen = new Set();
    for (const ball of balls) {
      seen.add(ball.id);
      let m = ballMeshes.get(ball.id);
      if (!m) {
        m = new THREE.Group();
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.22, 28, 22),
          new THREE.MeshPhysicalMaterial({ color: 0xf4f7ff, metalness: 0.95, roughness: 0.12,
            clearcoat: 0.8, clearcoatRoughness: 0.15,
            emissive: 0x8899ff, emissiveIntensity: 0.18 }));
        sphere.castShadow = true; m.add(sphere);
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14),
          new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.38,
            blending: THREE.AdditiveBlending, depthWrite: false }));
        m.add(halo);
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(22 * 3), 3));
        const trail = new THREE.Line(trailGeo,
          new THREE.LineBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.75 }));
        scene.add(trail);
        m.userData = { sphere, trail, hist: ball.trailSeed ? ball.trailSeed.map((p) => p.clone()) : [] };
        scene.add(m); ballMeshes.set(ball.id, m);
      }
      const t = ball.body.translation();
      m.position.copy(P(t.x, t.y, 0.24 + (ball.rideHeight || 0)));
      const v = ball.body.linvel();
      m.userData.sphere.rotation.x += v.y * 0.03;
      m.userData.sphere.rotation.z -= v.x * 0.03;
      const hist = m.userData.hist;
      hist.unshift(m.position.clone());
      if (hist.length > 22) hist.pop();
      const attr = m.userData.trail.geometry.getAttribute('position');
      for (let i = 0; i < 22; i++) {
        const p = hist[Math.min(i, hist.length - 1)] ?? m.position;
        attr.setXYZ(i, p.x, p.y, p.z);
      }
      attr.needsUpdate = true;
    }
    for (const [id, m] of ballMeshes) {
      if (!seen.has(id)) { scene.remove(m); scene.remove(m.userData.trail); ballMeshes.delete(id); }
    }
  }

  // HUD + banner + toast.
  const el = (id) => document.getElementById(id);
  const shown = { score: 0 };
  let toastTween = null;
  function banner(main, sub = '') {
    el('bannerMain').textContent = main;
    el('bannerSub').textContent = sub;
    const b = el('banner');
    gsap.killTweensOf(b);
    gsap.fromTo(b, { opacity: 0, scale: 0.55, y: -30 },
      { opacity: 1, scale: 1, y: 0, duration: 0.38, ease: 'back.out(1.8)' });
    gsap.to(b, { opacity: 0, scale: 1.12, duration: 0.4, delay: 2.6, ease: 'power2.in' });
  }
  function toast(text) {
    const t = el('toast');
    t.textContent = text;
    if (toastTween) toastTween.kill();
    toastTween = gsap.timeline()
      .fromTo(t, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.25 })
      .to(t, { opacity: 0, duration: 0.35, delay: 1.9 });
  }
  function updateHUD(s) {
    gsap.to(shown, { score: s.score, duration: 0.45, ease: 'power2.out', overwrite: true,
      onUpdate: () => { el('score').textContent = fmt(shown.score); } });
    el('ballNo').textContent = `${Math.min(s.ball, 3)} / 3${s.extraBalls ? ` +${s.extraBalls} extra` : ''}`;
    el('multi').textContent = `x${s.multiplier}${s.crowdBonus ? ` +crowd ${s.crowdBonus * 100}%` : ''}`;
    el('comboNo').textContent = s.comboCount ? `· ${s.comboCount} hits` : '';
    el('comboBar').firstElementChild.style.width = `${s.comboFraction * 100}%`;
    el('crowdNo').textContent = `· ${s.crowdMood}`;
    el('crowdBar').firstElementChild.style.width = `${s.crowdLevel}%`;
    el('best').textContent = fmt(s.best);
    el('skill').textContent = s.skillShots ? `${s.skillShots} hit` : '—';
  }
  function refreshPanels(s) {
    el('stallGrid').innerHTML = s.stalls.map((st) =>
      `<div class="stall${st.lit ? ' lit' : ''}">${st.name}</div>`).join('') +
      `<div class="stall golden${s.goldenLit ? ' lit' : ''}">★ GOLDEN STALL ${s.goldenLit ? 'JACKPOT LIT' : 'light all 5'}</div>`;
    el('missionNo').textContent = s.missionsDone >= 3 ? 'ALL DONE' : `${s.missionIndex + 1} / 3`;
    el('missionName').textContent = s.missionsDone >= 3 ? 'Night Market Legend' : s.mission.name;
    el('missionSteps').innerHTML = s.missionsDone >= 3
      ? '<div class="step done">✓ All 3 trader missions complete</div>'
      : s.mission.steps.map((st, i) =>
          `<div class="step ${i < s.missionStep ? 'done' : i === s.missionStep ? 'next' : ''}">` +
          `${i < s.missionStep ? '✓' : i === s.missionStep ? '▶' : '○'} ${st.label}</div>`).join('');
    const mb = (id, earned, label) => {
      const e = el(id);
      e.textContent = `${earned ? '✓' : '○'} ${label}`;
      e.className = 'step' + (earned ? ' done' : '');
    };
    mb('mbStall', s.mbEarned.stall, 'Stall Multiball — light all 5 stalls');
    mb('mbMission', s.mbEarned.mission, 'Mission Multiball — finish 3 missions');
    mb('mbCombo', s.mbEarned.combo, 'Combo Multiball — reach combo x10');
  }

  let elapsed = 0;
  function frame(dt, crowdLevel) {
    elapsed += dt;
    wheel.rotation.z += dt * 0.12;
    const bob = 0.03 + crowdLevel / 100 * 0.16;
    for (const h of crowdHeads)
      h.position.y = h.userData.baseY + Math.abs(Math.sin(elapsed * (2.4 + crowdLevel / 20) + h.userData.phase)) * bob;
    for (let i = 0; i < bulbMats.length; i++) {
      const c = bulbMats[i].color;
      const tw = 0.82 + 0.18 * Math.sin(elapsed * 4 + i * 1.7);
      bulbMats[i].color.setRGB(c.r, c.g, c.b).multiplyScalar(1); // keep hue; twinkle via scale below
      bulbMats[i].opacity = tw; bulbMats[i].transparent = true;
    }
    batch.update(dt);
    renderer.render(scene, camera);
  }
  function introCamera() {
    camera.position.set(0, 19, 17);
    gsap.to(camera.position, { x: CAM_HOME.x, y: CAM_HOME.y, z: CAM_HOME.z,
      duration: 1.7, ease: 'power3.out',
      onUpdate: () => camera.lookAt(0, 0, 0.45) });
  }
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  return { scene, camera, renderer, visuals, registerVisual, flash, setGlow, burst,
           snapScore(n) { shown.score = n; el('score').textContent = fmt(n); },
           syncBalls, banner, toast, updateHUD, refreshPanels, frame, introCamera, textPlate };
}
