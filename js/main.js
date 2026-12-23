// Body Parts Sandbox - game loop, physics, orbit camera, prompts and state.
import * as THREE from 'three';
import { Input } from './input.js';
import { buildWorld } from './world.js';
import { createPlayer, HEAD_R } from './player.js';
import { createSfx } from './audio.js';

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const body = document.body;
const areaNameEl = $('areaName');
const areaHintEl = $('areaHint');
const toastEl = $('toast');
const promptEl = $('prompt');
const promptText = $('promptText');
const promptHint = $('promptHint');
const titleScreen = $('titleScreen');
const pauseScreen = $('pauseScreen');
const padLine = $('padLine');
const fadeEl = $('fade');

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const SKY = '#84cdff';
const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog('#a9dcff', 55, 135);

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 300);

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
const sfx = createSfx();

// ---------- input ----------
const input = new Input();
if (input.isTouch) body.classList.add('is-touch');
window.addEventListener('touchstart', () => body.classList.add('is-touch'), { passive: true, once: true });
input.bindTouch({
  stickEl: $('stick'), knobEl: $('stickKnob'),
  lookEl: $('lookPad'), lookKnobEl: $('lookKnob'),
  jumpEl: $('btnJump'), grabEl: $('btnGrab'),
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- constants ----------
const R = HEAD_R;
const GRAV = 26;
const MOVE_SPEED = 6.4;
const JUMP_V = 9.6;
const STEP = 0.5;
const START_POS = new THREE.Vector3(-7.6, 2.4 + R, -3.1);
const START_YAW = -Math.PI / 2 + 0.25; // behind the playset, looking down the slide
const START_PITCH = 0.34;
const KICK_YAW = -0.5; // side-on follow view as the head leaves the playset
const KICK_PITCH = 0.4;
const PITCH_MIN = 0.06;
const PITCH_MAX = 1.12;
const CAM_DIST = 7.0;
const TURN_SPEED = 2.7;
const PITCH_SPEED = 1.8;
const KICK_HIT = 0.46;
const KICK_END = 1.3;
const SHOT_T = 2.1;
const SAFE_YAW = 0; // camera south of the head when arriving in the cavern

const clamp = (v, a, b2) => Math.min(b2, Math.max(a, v));
const lerp = (a, b2, k) => a + (b2 - a) * k;
function approach(v, target, maxDelta) {
  const d = target - v;
  if (Math.abs(d) <= maxDelta) return target;
  return v + Math.sign(d) * maxDelta;
}

// ---------- game state ----------
let state = 'title'; // title | playing | paused
let phase = 'kick'; // kick | play | shot | hole
let tGlobal = 0;
let tPlay = 0;
let inCavern = false;
let jumpUnlocked = false;

let camYaw = START_YAW;
let camPitch = START_PITCH;
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const desiredCam = new THREE.Vector3();
const desiredLook = new THREE.Vector3();

const P = {
  pos: START_POS.clone(),
  vel: new THREE.Vector3(),
  grounded: true,
};
let jumpBuffer = 0;
let grabQueued = false;
let kickT = 0;
let kickHit = false;
let kickCamDone = false;
const CINE_POS = new THREE.Vector3(-8.15, 3.85, 5.0);
const CINE_LOOK = new THREE.Vector3(-8.35, 3.2, -3.1);
let shotT = 0;
let shotHit = false;
let shotT0 = 0;
let holeT = 0;
let fadeVal = 0;
let fadeDir = 0; // 1 fading out, -1 fading in
let holeTeleported = false;
let golferSwingT = -1;
let nearTee = false;
let nearForeman = false;
let toastTimer = 0;
let padLineState = null;
let bonkTimer = 0;
let splashTimer = 0;
let areaKey = '';
const lastBonk = { mat: null, pitch: 0, t: 0 };

// ---------- UI helpers ----------
function showToast(text, duration = 3.2) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration * 1000);
}
function setStateClass() {
  body.classList.remove('state-title', 'state-playing', 'state-paused');
  body.classList.add('state-' + state);
}
function updatePrompt() {
  if (state !== 'playing' || phase !== 'play' || (!nearTee && !nearForeman)) {
    promptEl.classList.add('hidden');
    return;
  }
  const useHint = input.isTouch ? 'TAP USE' : input.padConnected ? 'PRESS X' : 'PRESS E';
  if (nearTee) {
    promptText.textContent = 'TEE';
    promptHint.textContent = useHint;
  } else {
    promptText.textContent = '???';
    promptHint.textContent = 'TALK LATER';
  }
  promptEl.classList.remove('hidden');
}
function updateArea(force = false) {
  let name;
  let hint;
  if (inCavern) {
    name = 'Mole Cavern';
    hint = 'Find the mole with the yellow "!"';
  } else if (P.pos.x > 52) {
    name = 'Golf Course';
    hint = 'Roll to the first tee and press USE';
  } else if (P.pos.x > 31) {
    name = 'Dirt Road';
    hint = 'Cross the creek bridge to the golf course';
  } else if (P.pos.x > -14.5 && P.pos.x < 14.5 && P.pos.z > -12.5 && P.pos.z < 12.5) {
    name = 'Playground';
    hint = 'Roll down the slide!';
  } else {
    name = 'Tumbleweed Park';
    hint = 'Dirt road → over the hill, to the east';
  }
  const key = name + '|' + hint;
  if (!force && key === areaKey) return;
  areaKey = key;
  areaNameEl.textContent = name;
  areaHintEl.textContent = hint;
}

// ---------- bonks ----------
function doBonk(material, strength) {
  if (bonkTimer > 0) return;
  bonkTimer = 0.11;
  sfx.bonk(material, strength);
  lastBonk.mat = material;
  lastBonk.pitch = sfx.stats.last ? sfx.stats.last.pitch : 1;
  lastBonk.t = performance.now();
}

// ---------- collisions: sphere against 3D solids ----------
let contactGround = false;
function pushOut(nx, ny, nz, pen, material, impact) {
  P.pos.x += nx * pen;
  P.pos.y += ny * pen;
  P.pos.z += nz * pen;
  const vn = P.vel.x * nx + P.vel.y * ny + P.vel.z * nz;
  if (vn < 0) {
    const speed = -vn;
    const beforeY = P.vel.y;
    P.vel.x -= nx * vn;
    P.vel.y -= ny * vn;
    P.vel.z -= nz * vn;
    if (ny > 0.6 && beforeY <= 0.01) {
      contactGround = true;
      if (speed > 3.2) doBonk(material, clamp(speed / 11, 0.35, 1.15));
    } else if (speed > 1.7 && ny < 0.6) {
      doBonk(material, clamp(speed / 8.5, 0.3, 1.15));
    }
    void impact;
  }
}

function collideSolids() {
  const solids = world.solids;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (s.t === 'cyl') {
        const cy = clamp(P.pos.y, s.y0, s.y1);
        const dx = P.pos.x - s.x;
        const dy = P.pos.y - cy;
        const dz = P.pos.z - s.z;
        const rr = s.r + R;
        // quick reject
        if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= rr * rr) continue;
        let d = Math.sqrt(d2);
        let nx;
        let ny;
        let nz;
        if (d > 1e-6) {
          nx = dx / d;
          ny = dy / d;
          nz = dz / d;
        } else {
          nx = dx >= 0 ? 1 : -1;
          ny = 0;
          nz = 0;
          d = 0;
        }
        pushOut(nx, ny, nz, rr - d, s.m);
      } else {
        // AABB
        if (P.pos.x < s.x1 - R || P.pos.x > s.x2 + R || P.pos.z < s.z1 - R || P.pos.z > s.z2 + R || P.pos.y < s.y0 - R || P.pos.y > s.y1 + R) continue;
        const cx = clamp(P.pos.x, s.x1, s.x2);
        const cy = clamp(P.pos.y, s.y0, s.y1);
        const cz = clamp(P.pos.z, s.z1, s.z2);
        const dx = P.pos.x - cx;
        const dy = P.pos.y - cy;
        const dz = P.pos.z - cz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 1e-9) {
          if (d2 >= R * R) continue;
          const d = Math.sqrt(d2);
          pushOut(dx / d, dy / d, dz / d, R - d, s.m);
        } else {
          // Centre is inside the box: leave through the nearest face.
          const dxl = P.pos.x - s.x1;
          const dxr = s.x2 - P.pos.x;
          const dyl = P.pos.y - s.y0;
          const dyr = s.y1 - P.pos.y;
          const dzl = P.pos.z - s.z1;
          const dzr = s.z2 - P.pos.z;
          const m = Math.min(dxl, dxr, dyl, dyr, dzl, dzr);
          if (m === dxl) pushOut(-1, 0, 0, dxl + R, s.m);
          else if (m === dxr) pushOut(1, 0, 0, dxr + R, s.m);
          else if (m === dyl) pushOut(0, -1, 0, dyl + R, s.m);
          else if (m === dyr) pushOut(0, 1, 0, dyr + R, s.m);
          else if (m === dzl) pushOut(0, 0, -1, dzl + R, s.m);
          else pushOut(0, 0, 1, dzr + R, s.m);
        }
      }
    }
  }
}

function inWater(x, z) {
  for (const w of world.water) {
    if (w.round) {
      const dx = x - w.round.x;
      const dz = z - w.round.z;
      if (dx * dx + dz * dz < w.round.r * w.round.r) return w.name;
    } else if (x >= w.x1 && x <= w.x2 && z >= w.z1 && z <= w.z2) return w.name;
  }
  return null;
}

// ---------- player physics ----------
const _axis = new THREE.Vector3();
const _q = new THREE.Quaternion();

function stepPlayer(dt, mx, mz, coast = false) {
  // Coasting (after the kick, or in a scripted moment) keeps its speed.
  if (!coast) {
    const acc = P.grounded ? 42 : 18;
    P.vel.x = approach(P.vel.x, mx * MOVE_SPEED, acc * dt);
    P.vel.z = approach(P.vel.z, mz * MOVE_SPEED, acc * dt);
  }

  // Jump (only after it is unlocked)
  if (jumpBuffer > 0 && P.grounded && jumpUnlocked) {
    P.vel.y = JUMP_V;
    P.grounded = false;
    jumpBuffer = 0;
    contactGround = false;
    sfx.jump();
  }

  P.vel.y -= GRAV * dt;
  if (P.vel.y < -34) P.vel.y = -34;

  const prevX = P.pos.x;
  const prevZ = P.pos.z;
  const prevFeet = P.pos.y - R;

  P.pos.x += P.vel.x * dt;
  P.pos.y += P.vel.y * dt;
  P.pos.z += P.vel.z * dt;

  contactGround = false;
  collideSolids();
  world.confine(P.pos, inCavern);

  // Ground: hills, ramps, decks, water and the cavern floor.
  const feet = P.pos.y - R;
  const g = world.groundInfo(P.pos.x, P.pos.z, prevFeet + STEP);
  if (P.vel.y <= 0 && feet <= g.h + 0.0001) {
    const impact = -P.vel.y;
    P.pos.y = g.h + R;
    P.vel.y = 0;
    if (!P.grounded && impact > 2.2) {
      if (g.m === 'water') doBonk('water', clamp(impact / 9, 0.4, 1.1));
      else if (impact > 4.2) doBonk(g.m, clamp(impact / 11, 0.3, 1.1));
    }
    P.grounded = true;
  } else {
    P.grounded = contactGround;
  }

  // Splash and drag in water (creek, pond, water hazard)
  const wn = inWater(P.pos.x, P.pos.z);
  if (wn && P.pos.y - R < 0.3) {
    if (splashTimer <= 0) {
      splashTimer = 1.1;
      doBonk('water', 0.95);
      if (wn !== 'creek') sfx.splashBig();
    }
    P.vel.x *= 1 - 2.2 * dt;
    P.vel.z *= 1 - 2.2 * dt;
  }

  // Roll the head by the distance it travelled on the ground.
  const movedX = P.pos.x - prevX;
  const movedZ = P.pos.z - prevZ;
  const dist = Math.hypot(movedX, movedZ);
  if (P.grounded && dist > 1e-5) {
    _axis.set(movedZ, 0, -movedX).normalize();
    _q.setFromAxisAngle(_axis, dist / R);
    player.head.quaternion.premultiply(_q);
  }

  player.group.position.copy(P.pos);
}

// ---------- camera ----------
function computeGameCamera(outPos, outLook) {
  const cp = Math.cos(camPitch);
  const sp = Math.sin(camPitch);
  outLook.set(P.pos.x, P.pos.y + 0.45, P.pos.z);
  outPos.set(
    outLook.x + Math.sin(camYaw) * cp * CAM_DIST,
    outLook.y + sp * CAM_DIST,
    outLook.z + Math.cos(camYaw) * cp * CAM_DIST,
  );
  if (inCavern) {
    const c = world.cavern;
    // keep the camera inside the cave
    const dx = outPos.x - c.center.x;
    const dz = outPos.z - c.center.z;
    const d = Math.hypot(dx, dz);
    const max = c.radius - 1.6;
    if (d > max) {
      outPos.x = c.center.x + (dx / d) * max;
      outPos.z = c.center.z + (dz / d) * max;
    }
    if (outPos.y > c.floorY + 5.6) outPos.y = c.floorY + 5.6;
    if (outPos.y < c.floorY + 1.0) outPos.y = c.floorY + 1.0;
  } else if (outPos.y < 0.7) {
    outPos.y = 0.7;
  }
}

function updateCamera(dt) {
  computeGameCamera(desiredCam, desiredLook);
  camPos.lerp(desiredCam, 1 - Math.exp(-11 * dt));
  camLook.lerp(desiredLook, 1 - Math.exp(-16 * dt));
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

function snapCamera() {
  computeGameCamera(camPos, camLook);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

function updateTitleCamera(t) {
  const a = 0.55 + Math.sin(t * 0.09) * 0.3;
  camera.position.set(0.2 + Math.sin(a) * 12.5, 7.0 + Math.sin(t * 0.2) * 0.4, 0.6 + Math.cos(a) * 12.5);
  camera.lookAt(-5.2, 2.7, -2.4);
}

function setCavernEnv(on) {
  for (const l of world.cavern.lights) {
    if (on && !l.parent) scene.add(l);
    else if (!on && l.parent) scene.remove(l);
  }
  if (on) {
    scene.background.set('#130d0a');
    scene.fog.color.set('#1a130e');
    scene.fog.near = 13;
    scene.fog.far = 54;
    sun.intensity = 0.5;
    hemi.intensity = 0.42;
  } else {
    scene.background.set(SKY);
    scene.fog.color.set('#a9dcff');
    scene.fog.near = 55;
    scene.fog.far = 135;
    sun.intensity = 2.05;
    hemi.intensity = 1.15;
  }
}

// ---------- tee shot and the hole ----------
function startShot() {
  if (phase !== 'play' || inCavern) return;
  phase = 'shot';
  shotT = 0;
  shotHit = false;
  P.vel.set(0, 0, 0);
  P.pos.y = R;
  grabQueued = false;
  golferSwingT = 0;
  sfx.shout();
  showToast('"Foooouuurrr!"', 2.2);
  promptEl.classList.add('hidden');
}

function teleportToCavern() {
  const c = world.cavern;
  inCavern = true;
  holeTeleported = true;
  setCavernEnv(true);
  P.pos.set(c.spawn.x, c.floorY + R + 0.02, c.spawn.z);
  P.vel.set(0, 0, 0);
  P.grounded = true;
  player.head.quaternion.identity();
  camYaw = SAFE_YAW;
  camPitch = 0.42;
  snapCamera();
  updateArea(true);
  showToast('Welcome to the Mole Cavern! Mind the locals.', 4);
}

// ---------- state changes ----------
function resetRun() {
  P.pos.copy(START_POS);
  P.vel.set(0, 0, 0);
  P.grounded = true;
  player.head.quaternion.identity();
  player.group.position.copy(P.pos);
  camYaw = START_YAW;
  camPitch = START_PITCH;
  phase = 'kick';
  kickT = 0;
  kickHit = false;
  kickCamDone = false;
  shotT = 0;
  shotHit = false;
  holeT = 0;
  golferSwingT = -1;
  jumpBuffer = 0;
  grabQueued = false;
  bonkTimer = 0;
  splashTimer = 0;
  tPlay = 0;
  nearTee = false;
  nearForeman = false;
  inCavern = false;
  fadeDir = 0;
  fadeVal = 0;
  holeTeleported = false;
  fadeEl.style.opacity = '0';
  setCavernEnv(false);
  world.resetActors();
  updateArea(true);
  promptEl.classList.add('hidden');
  snapCamera();
}

function startGame() {
  if (state !== 'title') return;
  sfx.unlock();
  resetRun();
  titleScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  state = 'playing';
  setStateClass();
  showToast('Hyah! Down the slide you go!', 2.2);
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

function updatePadLine() {
  const st = input.padConnected ? 'connected:' + input.padName : 'none';
  if (st === padLineState) return;
  padLineState = st;
  if (input.padConnected) {
    padLine.textContent = 'Controller connected — press A to play';
    padLine.classList.add('connected');
  } else {
    padLine.innerHTML = 'On a controller: press <b>A</b> to play';
    padLine.classList.remove('connected');
  }
}

// ---------- per-frame game update ----------
function updateGame(dt, st) {
  tPlay += dt;
  bonkTimer -= dt;
  splashTimer -= dt;

  // Free look: right stick / look pad / J L I K orbit the camera around the head.
  camYaw -= st.lookX * TURN_SPEED * dt;
  camPitch = clamp(camPitch + st.lookY * PITCH_SPEED * dt, PITCH_MIN, PITCH_MAX);

  const playing = phase === 'play';
  const fx = -Math.sin(camYaw);
  const fz = -Math.cos(camYaw);
  const rx = Math.cos(camYaw);
  const rz = -Math.sin(camYaw);
  let mx = 0;
  let mz = 0;
  if (playing) {
    mx = rx * st.x + fx * st.y;
    mz = rz * st.x + fz * st.y;
    const mm = Math.hypot(mx, mz);
    if (mm > 1) {
      mx /= mm;
      mz /= mm;
    }
  }

  if (phase === 'kick') {
    kickT += dt;
    if (!kickHit && kickT >= KICK_HIT) {
      kickHit = true;
      P.vel.set(8.0, 1.5, 0);
      P.grounded = false;
      sfx.grunt();
    }
    stepPlayer(dt, 0, 0, kickHit);
    // Hand control over once the head is off the end of the slide.
    if (kickT >= KICK_END && (P.pos.x > 4.3 || kickT > 5)) {
      phase = 'play';
      updateArea(true);
      showToast('You are rolling! Roll east, over the hill, to the dirt road.', 4);
    }
  }
  if (phase === 'kick' && !kickCamDone) {
    // Side-on view of the kid and the head on top of the playset.
    camera.position.copy(CINE_POS);
    camera.lookAt(CINE_LOOK);
    if (kickHit && P.pos.x > -6.2) {
      kickCamDone = true;
      camYaw = KICK_YAW;
      camPitch = KICK_PITCH;
      snapCamera();
    }
  } else if (phase === 'kick' && kickCamDone) {
    // Swing from the side view round behind the head as it rolls down the slide.
    const k = clamp((P.pos.x + 6.2) / 8.2, 0, 1);
    camYaw = lerp(KICK_YAW, START_YAW, k);
    camPitch = lerp(KICK_PITCH, START_PITCH, k);
  } else if (phase === 'play') {
    stepPlayer(dt, mx, mz);
    jumpBuffer -= dt;
    // Interactions
    const tee = world.tee;
    const dTee = Math.hypot(P.pos.x - tee.x, P.pos.z - tee.z);
    nearTee = !inCavern && dTee < tee.r && Math.abs(P.pos.y - R) < 0.7;
    const fm = world.cavern.foreman;
    const dFm = Math.hypot(P.pos.x - fm.x, P.pos.z - fm.z);
    nearForeman = inCavern && dFm < 2.9 && P.pos.y < -10;
    if (grabQueued && nearTee) startShot();
  } else if (phase === 'shot') {
    shotT += dt;
    if (shotT < 0.3) {
      P.pos.set(P.pos.x, R, P.pos.z);
      P.vel.set(0, 0, 0);
    } else if (!shotHit) {
      shotHit = true;
      shotT0 = shotT;
      const hole = world.hole;
      const T = SHOT_T;
      const dx = hole.x - P.pos.x;
      const dz = hole.z - P.pos.z;
      P.vel.set(dx / T, (R - P.pos.y + 0.5 * GRAV * T * T) / T, dz / T);
      P.grounded = false;
      sfx.swing();
    } else {
      P.vel.y -= GRAV * dt;
      P.pos.x += P.vel.x * dt;
      P.pos.y += P.vel.y * dt;
      P.pos.z += P.vel.z * dt;
      // fast forward spin in the air
      const hs = Math.hypot(P.vel.x, P.vel.z);
      if (hs > 0.1) {
        _axis.set(P.vel.z / hs, 0, -P.vel.x / hs);
        _q.setFromAxisAngle(_axis, 16 * dt);
        player.head.quaternion.premultiply(_q);
      }
      if (P.pos.y <= R + 0.02 && P.vel.y < 0 && shotT - shotT0 > 0.5) {
        const hole = world.hole;
        phase = 'hole';
        holeT = 0;
        P.pos.set(hole.x, R, hole.z);
        P.vel.set(0, -1.5, 0);
        world.setFlag(false);
        sfx.holeIn();
        showToast('Hole in one!', 1.8);
      }
    }
  } else if (phase === 'hole') {
    holeT += dt;
    // Fall into the hole until the screen is black; after the teleport, hold still.
    if (!holeTeleported) {
      P.vel.y -= GRAV * 0.75 * dt;
      P.pos.y += P.vel.y * dt;
      player.head.rotation.y += dt * 6;
      if (P.pos.y < -2.4 && fadeDir === 0) fadeDir = 1;
    }
  }

  player.group.position.copy(P.pos);

  // Fade through to the cavern and back.
  if (fadeDir !== 0) {
    fadeVal = clamp(fadeVal + (fadeDir * dt) / 0.45, 0, 1);
    fadeEl.style.opacity = fadeVal.toFixed(3);
    if (fadeDir > 0 && fadeVal >= 1 && !holeTeleported) {
      teleportToCavern();
      fadeDir = -1;
      holeT = 0;
    } else if (fadeDir < 0 && fadeVal <= 0) {
      fadeDir = 0;
      phase = 'play';
      updateArea(true);
    }
  }

  // Tee man waves when the head comes near, and swings when he takes the shot.
  if (golferSwingT >= 0) {
    golferSwingT += dt;
    if (golferSwingT > 1.4) golferSwingT = -1;
  }
  const gp = world.golferPos;
  const golferWave = phase === 'play' && !inCavern && Math.hypot(P.pos.x - gp.x, P.pos.z - gp.z) < 9;

  updatePrompt();
  updateArea();
  if (!(phase === 'kick' && !kickCamDone)) updateCamera(dt);
  world.update(dt, tGlobal, { kickT: phase === 'kick' ? kickT : (kickHit ? 2 : -1), golferWave, golferSwingT, player: P.pos, camera });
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
  const aspect = w / Math.max(1, h);
  camera.aspect = aspect;
  // Narrow portrait screens get a wider view so the action is not cropped.
  camera.fov = aspect >= 0.8 ? 58 : Math.min(74, 58 + (0.8 - aspect) * 40);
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

  for (const e of st.events) {
    if (state === 'title') {
      if (e === 'jump' || e === 'grab') startGame();
    } else if (state === 'playing') {
      if (e === 'jump') jumpBuffer = 0.14;
      else if (e === 'grab') grabQueued = true;
      else if (e === 'pause') setPaused(true);
    } else if (state === 'paused') {
      if (e === 'pause' || e === 'jump' || e === 'grab') setPaused(false);
    }
  }

  if (state === 'title') {
    updateTitleCamera(tGlobal);
    world.update(dt, tGlobal, { kickT: -1, golferWave: false, golferSwingT: -1, player: P.pos, camera });
    updatePadLine();
  } else if (state === 'playing') {
    updateGame(dt, st);
  }

  // Keep the shadow box around the head wherever it is.
  sun.position.set(P.pos.x + 16, P.pos.y + 28, P.pos.z + 14);
  sun.target.position.set(P.pos.x, P.pos.y, P.pos.z);

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// ---------- DOM buttons ----------
function onTap(el, fn) {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    sfx.unlock();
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
  showToast('Fresh start! Hyah!', 2.4);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') setPaused(true);
});

// ---------- small debug hook for automated checks ----------
window.__BPS = {
  get state() { return state; },
  get phase() { return phase; },
  get pos() { return { x: P.pos.x, y: P.pos.y, z: P.pos.z }; },
  get vel() { return { x: P.vel.x, y: P.vel.y, z: P.vel.z }; },
  get grounded() { return P.grounded; },
  get camYaw() { return camYaw; },
  get camPitch() { return camPitch; },
  get inCavern() { return inCavern; },
  get jumpUnlocked() { return jumpUnlocked; },
  get nearTee() { return nearTee; },
  get nearForeman() { return nearForeman; },
  get kickT() { return kickT; },
  get area() { return areaNameEl.textContent; },
  get prompt() { return promptEl.classList.contains('hidden') ? null : promptText.textContent + ' | ' + promptHint.textContent; },
  get bonkCounts() { return Object.assign({}, sfx.stats.counts); },
  get lastBonk() { return Object.assign({}, lastBonk); },
  get golferWave() { return world.golfer.armL.rotation.z; },
  get info() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, programs: renderer.info.programs ? renderer.info.programs.length : 0 }; },
  player, world, input, startGame, resetRun, setPaused, sfx,
  unlockJump() { jumpUnlocked = true; body.classList.add('jump-unlocked'); },
  skipKick() { phase = 'play'; kickT = KICK_END; kickHit = true; updateArea(true); },
  startShot,
  teleport(x, z, y) {
    const floor = y === undefined ? world.groundInfo(x, z, 50).h : y;
    if (y !== undefined && y < -5) {
      inCavern = true;
      setCavernEnv(true);
    } else if (inCavern) {
      inCavern = false;
      setCavernEnv(false);
    }
    P.pos.set(x, floor + R + 0.02, z);
    P.vel.set(0, 0, 0);
    P.grounded = true;
    snapCamera();
    updateArea(true);
  },
  setCam(yaw, pitch) {
    camYaw = yaw;
    if (pitch !== undefined) camPitch = pitch;
    snapCamera();
  },
};
