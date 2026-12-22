// Body Parts Sandbox - game loop, physics, camera, HUD and state.
import * as THREE from 'three';
import { Input } from './input.js';
import { buildWorld, PART_DEFS, PARK_HALF } from './world.js';
import { createPlayer, extFor, HEAD_R } from './player.js';

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const body = document.body;
const partCountEl = $('partCount');
const iconEls = Array.from(document.querySelectorAll('#partIcons .badge'));
const compassEl = $('compass');
const compassArrow = $('compassArrow');
const compassLabel = $('compassLabel');
const toastEl = $('toast');
const promptEl = $('prompt');
const promptText = $('promptText');
const promptHint = $('promptHint');
const titleScreen = $('titleScreen');
const pauseScreen = $('pauseScreen');
const winScreen = $('winScreen');
const padLine = $('padLine');

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#84cdff');
scene.fog = new THREE.Fog('#a9dcff', 52, 112);

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 240);

const hemi = new THREE.HemisphereLight('#e6f6ff', '#7fa35c', 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 2.05);
sun.position.set(16, 28, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -23;
sun.shadow.camera.right = 23;
sun.shadow.camera.top = 23;
sun.shadow.camera.bottom = -23;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 90;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.04;
sun.target.position.set(0, 0, 0);
scene.add(sun, sun.target);

const world = buildWorld(scene);
const player = createPlayer(scene);

// ---------- audio (tiny synth, unlocked on first tap) ----------
let actx = null;
function unlockAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (_) { actx = null; }
}
function tone(freq, start, dur, type = 'triangle', vol = 0.1, slideTo = 0) {
  if (!actx) return;
  try {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    const t0 = actx.currentTime + start;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(actx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.04);
  } catch (_) { /* ignore */ }
}
const sfx = {
  jump: () => tone(320, 0, 0.16, 'triangle', 0.1, 640),
  land: () => tone(150, 0, 0.09, 'sine', 0.07, 80),
  pickup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.2, 'triangle', 0.11)),
  start: () => [392, 523, 659].forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle', 0.1)),
  win: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.1, 0.34, 'triangle', 0.11)),
};

// ---------- input ----------
const input = new Input();
if (input.isTouch) body.classList.add('is-touch');
window.addEventListener('touchstart', () => body.classList.add('is-touch'), { passive: true, once: true });
input.bindTouch({ stickEl: $('stick'), knobEl: $('stickKnob'), jumpEl: $('btnJump'), grabEl: $('btnGrab') });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- game state ----------
const R = HEAD_R;
const GRAV = 26;
const MOVE_SPEED = 6.4;
const JUMP_V = 9.6;
const HOP_V = 2.9;
const STEP = 0.5;
const START_POS = new THREE.Vector3(-6.55, 2.4 + R, -3.1);
const START_YAW = -Math.PI / 2; // camera behind the slide, looking east: forward rolls down the chute

let state = 'title';
let collected = new Set(['head']);
let tGlobal = 0;   // animation clock (always runs)
let tPlay = 0;     // time since this run started

const P = {
  pos: START_POS.clone(),
  vel: new THREE.Vector3(),
  grounded: true,
  ext: 0,
  hopTimer: 0.3,
};
const anim = { bodyYaw: 0, bodyYawTarget: 0, landSquash: 0, popT: {} };

let camYaw = START_YAW;
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const desiredCam = new THREE.Vector3();
const desiredLook = new THREE.Vector3();

let jumpBuffer = 0;
let grabQueued = false;
let nearPart = null;
let winTimer = 0;
let hintFollowShown = false;
let toastTimer = 0;
let padLineState = null;

const PART_FLAVOR = {
  torso: 'Torso found! Now you are somebody.',
  armL: 'Left arm found! Wave hello.',
  armR: 'Right arm found! Double wave.',
  legL: 'Left leg found! One step closer.',
  legR: 'Right leg found! You are whole again!',
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
function approach(v, target, maxDelta) {
  const d = target - v;
  if (Math.abs(d) <= maxDelta) return target;
  return v + Math.sign(d) * maxDelta;
}
function angLerp(a, b, k) {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * k;
}

// ---------- UI helpers ----------
function showToast(text, duration = 3.2) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration * 1000);
}
function setStateClass() {
  body.classList.remove('state-title', 'state-playing', 'state-paused', 'state-won');
  body.classList.add('state-' + state);
}
function updateBadges(popKey) {
  partCountEl.textContent = String(collected.size);
  for (const el of iconEls) {
    const key = el.dataset.part;
    el.classList.toggle('on', collected.has(key));
    if (key === popKey) {
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }
  }
}
function updatePrompt() {
  if (!nearPart || state !== 'playing') {
    promptEl.classList.add('hidden');
    return;
  }
  const def = PART_DEFS.find((d) => d.key === nearPart);
  promptText.textContent = `Pick up ${def.label}`;
  promptHint.textContent = input.isTouch ? 'TAP GRAB' : input.padConnected ? 'PRESS X' : 'PRESS E';
  promptEl.classList.remove('hidden');
}

// ---------- collisions ----------
function resolveWalls(pos, r) {
  const circles = world.circles;
  const boxes = world.boxes;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const min = c.r + r;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 0.0001;
        const push = min - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      }
    }
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const cx = clamp(pos.x, b.x1, b.x2);
      const cz = clamp(pos.z, b.z1, b.z2);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > 1e-9) {
        if (d2 < r * r) {
          const d = Math.sqrt(d2);
          pos.x += (dx / d) * (r - d);
          pos.z += (dz / d) * (r - d);
        }
      } else {
        // Centre is inside the box: push out through the nearest side.
        const l = pos.x - b.x1;
        const ri = b.x2 - pos.x;
        const tp = pos.z - b.z1;
        const bo = b.z2 - pos.z;
        const m = Math.min(l, ri, tp, bo);
        if (m === l) pos.x = b.x1 - r;
        else if (m === ri) pos.x = b.x2 + r;
        else if (m === tp) pos.z = b.z1 - r;
        else pos.z = b.z2 + r;
      }
    }
  }
}

// ---------- player physics ----------
const _axis = new THREE.Vector3();
const _q = new THREE.Quaternion();

function stepPlayer(dt, mx, mz, inputMag) {
  // Grow or shrink the body smoothly while keeping the feet planted.
  const extTarget = extFor(collected);
  if (P.ext !== extTarget) {
    const prev = P.ext;
    P.ext += (extTarget - P.ext) * (1 - Math.exp(-9 * dt));
    if (Math.abs(extTarget - P.ext) < 0.002) P.ext = extTarget;
    P.pos.y += P.ext - prev;
  }

  // Horizontal acceleration toward the wanted velocity (camera relative).
  const acc = P.grounded ? 44 : 22;
  P.vel.x = approach(P.vel.x, mx * MOVE_SPEED, acc * dt);
  P.vel.z = approach(P.vel.z, mz * MOVE_SPEED, acc * dt);

  // Jump
  if (jumpBuffer > 0 && P.grounded) {
    P.vel.y = JUMP_V;
    P.grounded = false;
    jumpBuffer = 0;
    P.hopTimer = 0.28;
    sfx.jump();
  }

  // Little hops while rolling along the ground.
  const speed = Math.hypot(P.vel.x, P.vel.z);
  P.hopTimer -= dt;
  if (P.grounded && speed > 2.0 && inputMag > 0.25 && P.hopTimer <= 0) {
    P.vel.y = HOP_V + speed * 0.07;
    P.grounded = false;
    P.hopTimer = 0.34 + Math.random() * 0.08;
  }

  P.vel.y -= GRAV * dt;
  if (P.vel.y < -34) P.vel.y = -34;

  const clearance = R + P.ext;
  const prevX = P.pos.x;
  const prevZ = P.pos.z;
  const prevFeetY = P.pos.y - clearance;

  // Move sideways first, then resolve walls.
  P.pos.x += P.vel.x * dt;
  P.pos.z += P.vel.z * dt;
  resolveWalls(P.pos, R * 0.92);
  const lim = PARK_HALF - 0.75;
  P.pos.x = clamp(P.pos.x, -lim, lim);
  P.pos.z = clamp(P.pos.z, -lim, lim);

  // Move vertically and find the ground or surface under the feet.
  P.pos.y += P.vel.y * dt;
  const feetY = P.pos.y - clearance;
  const gh = world.groundHeight(P.pos.x, P.pos.z, prevFeetY + STEP);
  if (P.vel.y <= 0 && feetY <= gh + 0.0001) {
    const impact = -P.vel.y;
    P.pos.y = gh + clearance;
    P.vel.y = 0;
    if (!P.grounded && impact > 5) {
      anim.landSquash = Math.min(1, impact / 16);
      if (impact > 10) sfx.land();
    }
    P.grounded = true;
  } else {
    P.grounded = false;
  }

  // Roll the head by the distance it travelled.
  const movedX = P.pos.x - prevX;
  const movedZ = P.pos.z - prevZ;
  const dist = Math.hypot(movedX, movedZ);
  if (dist > 1e-5) {
    _axis.set(movedZ, 0, -movedX).normalize();
    _q.setFromAxisAngle(_axis, dist / R);
    player.head.quaternion.premultiply(_q);
  }

  player.group.position.copy(P.pos);
}

function updateBodyVisuals(dt, t, speed) {
  const sf = Math.min(1, speed / MOVE_SPEED);
  if (speed > 0.5) anim.bodyYawTarget = Math.atan2(P.vel.x, P.vel.z);
  anim.bodyYaw = angLerp(anim.bodyYaw, anim.bodyYawTarget, 1 - Math.exp(-9 * dt));
  player.body.rotation.y = anim.bodyYaw;

  anim.landSquash = Math.max(0, anim.landSquash - dt * 5.5);
  const hopPhase = t * 12.5;
  const bob = P.grounded ? Math.abs(Math.sin(hopPhase)) * 0.055 * sf : 0;
  player.body.position.y = bob - anim.landSquash * 0.12;
  player.body.rotation.x = sf * 0.15 + (P.grounded ? 0 : 0.1);
  player.body.rotation.z = P.grounded ? Math.sin(hopPhase) * 0.045 * sf : 0;

  player.head.scale.set(1 + anim.landSquash * 0.12, 1 - anim.landSquash * 0.16, 1 + anim.landSquash * 0.12);

  const parts = player.parts;
  const k = 1 - Math.exp(-16 * dt);
  const sw = Math.sin(hopPhase) * sf;
  const air = P.grounded ? 0 : 1;
  parts.legL.rotation.x = lerp(parts.legL.rotation.x, P.grounded ? sw * 0.55 : 0.4, k);
  parts.legR.rotation.x = lerp(parts.legR.rotation.x, P.grounded ? -sw * 0.55 : -0.3, k);
  parts.armL.rotation.x = lerp(parts.armL.rotation.x, -sw * 0.5 - air * 0.55, k);
  parts.armR.rotation.x = lerp(parts.armR.rotation.x, sw * 0.5 - air * 0.55, k);

  for (const key of Object.keys(anim.popT)) {
    anim.popT[key] = Math.min(1, anim.popT[key] + dt * 2.8);
    const s = 1 + Math.sin(anim.popT[key] * Math.PI) * 0.32;
    parts[key].scale.setScalar(s);
    if (anim.popT[key] >= 1) {
      parts[key].scale.setScalar(1);
      delete anim.popT[key];
    }
  }
}

// ---------- camera ----------
function computeGameCamera(outPos, outLook) {
  const ext = P.ext;
  const dist = 6.9 + ext * 0.45;
  const height = 3.3 + ext * 0.5;
  outLook.set(P.pos.x, P.pos.y - ext * 0.5 + 0.35, P.pos.z);
  outPos.set(
    outLook.x + Math.sin(camYaw) * dist,
    outLook.y + height,
    outLook.z + Math.cos(camYaw) * dist,
  );
  if (outPos.y < 1.0) outPos.y = 1.0;
}

function updateCamera(dt) {
  const speed = Math.hypot(P.vel.x, P.vel.z);
  if (speed > 0.6) {
    const targetYaw = Math.atan2(-P.vel.x, -P.vel.z);
    camYaw = angLerp(camYaw, targetYaw, 1 - Math.exp(-2.1 * dt));
  }
  computeGameCamera(desiredCam, desiredLook);
  const kp = 1 - Math.exp(-9 * dt);
  const kl = 1 - Math.exp(-13 * dt);
  camPos.lerp(desiredCam, kp);
  camLook.lerp(desiredLook, kl);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

function snapCamera() {
  camYaw = START_YAW;
  computeGameCamera(camPos, camLook);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

function updateTitleCamera(t) {
  const a = -1.02 + Math.sin(t * 0.11) * 0.42;
  camera.position.set(Math.sin(a) * 17.5, 7.2 + Math.sin(t * 0.2) * 0.6, -0.5 + Math.cos(a) * 17.5);
  camera.lookAt(0, 2.3, -1.2);
}

// ---------- pickups ----------
function findNearPart() {
  for (const def of PART_DEFS) {
    if (collected.has(def.key)) continue;
    const dh = Math.hypot(P.pos.x - def.x, P.pos.z - def.z);
    const dv = Math.abs(P.pos.y - (def.y + 0.25));
    if (dh < 1.9 && dv < 2.5) return def.key;
  }
  return null;
}

function collectPart(key) {
  if (collected.has(key)) return;
  collected.add(key);
  world.setPickupVisible(key, false);
  player.setPartVisible(key, true);
  anim.popT[key] = 0;
  updateBadges(key);
  sfx.pickup();
  const n = collected.size;
  showToast(`${PART_FLAVOR[key]} (${n}/6)`, 3.6);
  if (n >= 6) winTimer = 1.3;
  nearPart = null;
  updatePrompt();
}

function nearestRemaining() {
  let best = null;
  let bd = Infinity;
  for (const def of PART_DEFS) {
    if (collected.has(def.key)) continue;
    const dx = def.x - P.pos.x;
    const dz = def.z - P.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < bd) {
      bd = d;
      best = def;
    }
  }
  return best ? { def: best, dist: bd } : null;
}

function updateCompass() {
  const near = nearestRemaining();
  if (!near) {
    compassEl.classList.add('done');
    return;
  }
  compassEl.classList.remove('done');
  const dx = near.def.x - P.pos.x;
  const dz = near.def.z - P.pos.z;
  const fx = -Math.sin(camYaw);
  const fz = -Math.cos(camYaw);
  const rx = Math.cos(camYaw);
  const rz = -Math.sin(camYaw);
  const relX = dx * rx + dz * rz;
  const relF = dx * fx + dz * fz;
  const deg = (Math.atan2(relX, relF) * 180) / Math.PI;
  compassArrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
  compassLabel.textContent = `${near.def.label} · ${Math.max(1, Math.round(near.dist))} m`;
}

// ---------- state changes ----------
function resetRun() {
  collected = new Set(['head']);
  for (const def of PART_DEFS) {
    world.setPickupVisible(def.key, true);
    player.setPartVisible(def.key, false);
  }
  P.pos.copy(START_POS);
  P.vel.set(0, 0, 0);
  P.grounded = true;
  P.ext = 0;
  P.hopTimer = 0.3;
  anim.bodyYaw = 0;
  anim.bodyYawTarget = 0;
  anim.landSquash = 0;
  anim.popT = {};
  for (const key of Object.keys(player.parts)) {
    player.parts[key].scale.setScalar(1);
    player.parts[key].rotation.x = 0;
  }
  player.head.quaternion.identity();
  player.head.scale.setScalar(1);
  player.group.position.copy(P.pos);
  jumpBuffer = 0;
  grabQueued = false;
  nearPart = null;
  winTimer = 0;
  hintFollowShown = false;
  tPlay = 0;
  updateBadges();
  updatePrompt();
  snapCamera();
}

function startGame() {
  if (state !== 'title' && state !== 'won') return;
  unlockAudio();
  resetRun();
  titleScreen.classList.add('hidden');
  winScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  state = 'playing';
  setStateClass();
  sfx.start();
  showToast('Roll down the slide! Find your missing bits.', 4);
}

function setPaused(paused) {
  if (paused && state === 'playing') {
    state = 'paused';
    setStateClass();
    pauseScreen.classList.remove('hidden');
    promptEl.classList.add('hidden');
    clearTimeout(toastTimer);
    toastEl.classList.remove('show');
  } else if (!paused && state === 'paused') {
    state = 'playing';
    setStateClass();
    pauseScreen.classList.add('hidden');
    last = performance.now();
  }
}

function showWin() {
  state = 'won';
  setStateClass();
  winScreen.classList.remove('hidden');
  promptEl.classList.add('hidden');
  clearTimeout(toastTimer);
  toastEl.classList.remove('show');
  sfx.win();
}

function closeWin() {
  if (state !== 'won') return;
  state = 'playing';
  setStateClass();
  winScreen.classList.add('hidden');
  last = performance.now();
  showToast('The park is yours. Roll around and enjoy!', 3);
}

function updatePadLine() {
  const st = input.padConnected ? 'connected:' + input.padName : 'none';
  if (st === padLineState) return;
  padLineState = st;
  if (input.padConnected) {
    padLine.textContent = `Controller connected — press A to play`;
    padLine.classList.add('connected');
  } else {
    padLine.innerHTML = 'On a controller: press <b>A</b> to play';
    padLine.classList.remove('connected');
  }
}

// ---------- per-frame game update ----------
function updateGame(dt, st) {
  tPlay += dt;
  // Move input relative to the camera.
  const fx = -Math.sin(camYaw);
  const fz = -Math.cos(camYaw);
  const rx = Math.cos(camYaw);
  const rz = -Math.sin(camYaw);
  let mx = rx * st.x + fx * st.y;
  let mz = rz * st.x + fz * st.y;
  const mm = Math.hypot(mx, mz);
  if (mm > 1) {
    mx /= mm;
    mz /= mm;
  }
  stepPlayer(dt, mx, mz, Math.min(1, Math.hypot(st.x, st.y)));
  updateBodyVisuals(dt, tGlobal, Math.hypot(P.vel.x, P.vel.z));

  // Pickups
  nearPart = findNearPart();
  if (grabQueued && nearPart) collectPart(nearPart);
  grabQueued = false;
  updatePrompt();

  updateCamera(dt);
  world.update(dt, tGlobal);
  updateCompass();

  if (!hintFollowShown && tPlay > 7.5 && collected.size < 6) {
    hintFollowShown = true;
    showToast('Follow the gold arrow to the next body part.', 3.4);
  }
  if (winTimer > 0) {
    winTimer -= dt;
    if (winTimer <= 0) showWin();
  }
  jumpBuffer -= dt;
}

// ---------- main loop ----------
let last = performance.now();

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pw = Math.floor(w * dpr);
  const ph = Math.floor(h * dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
  }
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
resize();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;
  tGlobal += dt;

  const st = input.sample();
  let started = false;

  for (const e of st.events) {
    if (state === 'title') {
      if (e === 'jump' || e === 'grab') {
        startGame();
        started = true;
      }
    } else if (state === 'playing') {
      if (e === 'jump') jumpBuffer = 0.14;
      else if (e === 'grab') grabQueued = true;
      else if (e === 'pause') setPaused(true);
    } else if (state === 'paused') {
      if (e === 'pause' || e === 'jump' || e === 'grab') setPaused(false);
    } else if (state === 'won') {
      if (e === 'jump' || e === 'grab' || e === 'pause') closeWin();
    }
  }

  if (state === 'title') {
    updateTitleCamera(tGlobal);
    world.update(dt, tGlobal);
    updatePadLine();
  } else if (state === 'playing' && !started) {
    updateGame(dt, st);
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// ---------- DOM buttons ----------
function onTap(el, fn) {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    unlockAudio();
    fn(e);
  });
}
onTap($('startBtn'), () => startGame());
onTap(titleScreen, () => startGame());
onTap($('pauseBtn'), () => setPaused(true));
onTap($('resumeBtn'), () => setPaused(false));
onTap($('restartBtn'), () => {
  pauseScreen.classList.add('hidden');
  state = 'playing';
  resetRun();
  setStateClass();
  last = performance.now();
  showToast('Fresh start! Roll down the slide.', 3);
});
onTap($('keepBtn'), () => closeWin());
onTap($('againBtn'), () => {
  winScreen.classList.add('hidden');
  state = 'playing';
  resetRun();
  setStateClass();
  last = performance.now();
  sfx.start();
  showToast('Round two! Roll down the slide.', 3);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') setPaused(true);
});

// Small debug hook for automated checks (also handy for tinkering).
window.__BPS = {
  get state() { return state; },
  get collected() { return Array.from(collected); },
  get pos() { return { x: P.pos.x, y: P.pos.y, z: P.pos.z }; },
  get grounded() { return P.grounded; },
  get ext() { return P.ext; },
  get camYaw() { return camYaw; },
  get nearPart() { return nearPart; },
  get partDefs() { return PART_DEFS; },
  player, world, input, startGame, resetRun, setPaused,
  teleport(x, z) {
    P.pos.set(x, world.groundHeight(x, z, 50) + R + P.ext + 0.02, z);
    P.vel.set(0, 0, 0);
    snapCamera();
  },
};
