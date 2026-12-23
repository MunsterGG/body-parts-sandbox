// Characters: the fat kid on the playset, the golfer at the tee, and the moles.
import * as THREE from 'three';
import { mat, basicMat, C } from './build.js';

function part(parent, geo, color, x = 0, y = 0, z = 0, opt = {}) {
  const m = new THREE.Mesh(geo, opt.basic ? basicMat(color) : mat(color));
  m.position.set(x, y, z);
  if (opt.s) m.scale.set(opt.s[0], opt.s[1], opt.s[2]);
  if (opt.rx) m.rotation.x = opt.rx;
  if (opt.ry) m.rotation.y = opt.ry;
  if (opt.rz) m.rotation.z = opt.rz;
  m.castShadow = opt.cast !== false;
  parent.add(m);
  return m;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, k) => a + (b - a) * k;

// ---------------------------------------------------------------- fat kid
// Short, round, big belly. Faces +z locally, origin at the feet.
export function makeKid() {
  const g = new THREE.Group();
  const SKIN = '#f4b98f';
  const SHIRT = '#e8503a';
  const PANTS = '#3b5bdb';
  const SHOE = '#f4f1ea';

  const body = new THREE.Group();
  g.add(body);

  // Legs (pivot at the hips). The right leg does the kicking.
  const mkLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.36, 0);
    part(leg, new THREE.BoxGeometry(0.27, 0.26, 0.29), PANTS, 0, -0.1, 0);
    part(leg, new THREE.CylinderGeometry(0.085, 0.08, 0.28, 10), SKIN, 0, -0.3, 0);
    part(leg, new THREE.BoxGeometry(0.2, 0.11, 0.32), SHIRT, 0, -0.46, 0.05);
    part(leg, new THREE.BoxGeometry(0.21, 0.04, 0.34), SHOE, 0, -0.52, 0.05);
    body.add(leg);
    return leg;
  };
  const legL = mkLeg(1);
  const legR = mkLeg(-1);

  // Big belly in a red shirt.
  part(body, new THREE.SphereGeometry(0.42, 20, 14), SHIRT, 0, 0.74, 0.02, { s: [1.02, 0.95, 0.92] });
  part(body, new THREE.SphereGeometry(0.3, 16, 12), '#f58c5a', 0, 0.66, 0.22, { s: [0.72, 0.66, 0.34] });
  part(body, new THREE.BoxGeometry(0.17, 0.17, 0.04), C.yellow, 0, 0.9, 0.37, { rz: Math.PI / 4 });
  // Belt
  part(body, new THREE.CylinderGeometry(0.4, 0.4, 0.07, 18), '#2a2140', 0, 0.42, 0.02, { s: [1, 1, 0.85] });
  part(body, new THREE.BoxGeometry(0.12, 0.09, 0.04), C.yellow, 0, 0.42, 0.37);

  // Arms
  const mkArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.43, 1.0, 0.02);
    part(arm, new THREE.SphereGeometry(0.115, 12, 10), SHIRT, 0, 0, 0);
    part(arm, new THREE.CylinderGeometry(0.075, 0.068, 0.36, 10), SKIN, 0, -0.22, 0);
    part(arm, new THREE.SphereGeometry(0.095, 12, 10), SKIN, 0, -0.42, 0);
    arm.rotation.z = side * 0.6;
    body.add(arm);
    return arm;
  };
  const armL = mkArm(1);
  const armR = mkArm(-1);

  // Head with a baseball cap.
  const head = new THREE.Group();
  head.position.set(0, 1.16, 0.04);
  body.add(head);
  part(head, new THREE.SphereGeometry(0.2, 18, 14), SKIN, 0, 0, 0);
  part(head, new THREE.SphereGeometry(0.205, 18, 12), '#2a7de1', 0, 0.07, 0, { s: [1, 0.62, 1] });
  part(head, new THREE.BoxGeometry(0.3, 0.045, 0.2), '#2a7de1', 0, 0.045, 0.2);
  for (const sx of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.028, 8, 6), '#22222e', sx * 0.072, 0.01, 0.185);
    part(head, new THREE.SphereGeometry(0.045, 8, 6), '#f18f86', sx * 0.12, -0.045, 0.165, { s: [1, 0.7, 0.4] });
  }
  part(head, new THREE.BoxGeometry(0.1, 0.028, 0.03), '#8a2f22', 0, -0.085, 0.185);

  // Pose. kickT: seconds since the kick began, or negative for idle.
  function pose(kickT, t) {
    const idle = kickT < 0;
    if (idle) {
      body.rotation.x = Math.sin(t * 2.1) * 0.035;
      body.rotation.y = Math.sin(t * 1.3) * 0.06;
      body.position.y = 0;
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      armL.rotation.x = Math.sin(t * 2.1) * 0.08;
      armR.rotation.x = -Math.sin(t * 2.1) * 0.08;
      head.rotation.x = 0;
      return;
    }
    // 0 .. 0.34 wind up, 0.34 .. 0.5 strike, then follow through and settle.
    const wind = smooth(0, 0.34, kickT);
    const strike = smooth(0.34, 0.5, kickT);
    const settle = smooth(0.75, 1.4, kickT);
    const legBack = -1.45;
    const legFwd = 1.25;
    let lr;
    if (kickT < 0.34) lr = mix(0, legBack, wind);
    else lr = mix(legBack, legFwd, strike);
    lr = mix(lr, 0, settle) + Math.sin(kickT * 9) * 0.04 * settle * (1 - settle) * 4;
    legR.rotation.x = lr;
    legL.rotation.x = mix(0.35, 0, settle) * (kickT < 0.5 ? wind : 1);
    body.rotation.x = mix(mix(-0.22, 0.26, strike), 0, settle);
    body.rotation.y = mix(0, 0.18, settle);
    body.position.y = Math.sin(clamp(kickT - 0.5, 0, 1) * Math.PI) * 0.12 * (1 - settle);
    armL.rotation.x = mix(mix(-0.9, 0.7, strike), 0, settle) + Math.sin(t * 5) * 0.1 * settle;
    armR.rotation.x = mix(mix(0.6, -0.8, strike), 0, settle) - Math.sin(t * 5) * 0.1 * settle;
    head.rotation.x = mix(-0.1, 0.12, strike) * (1 - settle);
  }
  pose(-1, 0);

  return { group: g, pose, body, legR };
}

// ---------------------------------------------------------------- golfer
// A man in loud trousers with a cap and a club. Faces +z locally, origin at the feet.
export function makeGolfer() {
  const g = new THREE.Group();
  const SKIN = '#e9b78f';
  const SHIRT = '#ff7a59';
  const PANTS = '#7b4bc9';

  // Legs
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.13, 0.78, 0);
    part(leg, new THREE.BoxGeometry(0.21, 0.72, 0.24), PANTS, 0, -0.36, 0);
    part(leg, new THREE.BoxGeometry(0.11, 0.11, 0.03), C.yellow, 0, -0.2, 0.12, { rz: Math.PI / 4 });
    part(leg, new THREE.BoxGeometry(0.11, 0.11, 0.03), '#fff3c4', 0, -0.46, 0.12, { rz: Math.PI / 4 });
    part(leg, new THREE.BoxGeometry(0.23, 0.12, 0.36), '#f4f1ea', 0, -0.74, 0.05);
    g.add(leg);
  }
  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.78, 0);
  g.add(torso);
  part(torso, new THREE.BoxGeometry(0.5, 0.6, 0.3), SHIRT, 0, 0.32, 0);
  part(torso, new THREE.BoxGeometry(0.52, 0.07, 0.32), '#2a2140', 0, 0.04, 0);
  part(torso, new THREE.BoxGeometry(0.1, 0.08, 0.04), C.yellow, 0, 0.04, 0.17);
  // Collar
  part(torso, new THREE.BoxGeometry(0.2, 0.05, 0.22), '#ffffff', 0, 0.63, 0.05, { rx: 0.4 });

  // Head with cap and sunglasses
  const head = new THREE.Group();
  head.position.set(0, 0.86, 0);
  torso.add(head);
  part(head, new THREE.SphereGeometry(0.19, 18, 14), SKIN, 0, 0, 0);
  part(head, new THREE.SphereGeometry(0.198, 18, 12), '#ffffff', 0, 0.075, 0, { s: [1, 0.56, 1] });
  part(head, new THREE.BoxGeometry(0.28, 0.04, 0.2), C.red, 0, 0.06, 0.19);
  part(head, new THREE.BoxGeometry(0.27, 0.055, 0.04), '#22222e', 0, 0.015, 0.172);
  part(head, new THREE.BoxGeometry(0.05, 0.05, 0.04), '#22222e', 0, 0.015, 0.185);
  part(head, new THREE.SphereGeometry(0.045, 10, 8), '#d99a72', 0, -0.025, 0.19, { s: [1, 0.9, 1.1] });
  part(head, new THREE.BoxGeometry(0.15, 0.035, 0.05), '#5a3a22', 0, -0.085, 0.165);

  // Arms (pivot at shoulders on the torso)
  const mkArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.3, 0.56, 0);
    part(arm, new THREE.CylinderGeometry(0.085, 0.075, 0.18, 10), SHIRT, 0, -0.07, 0);
    part(arm, new THREE.CylinderGeometry(0.062, 0.058, 0.3, 10), SKIN, 0, -0.3, 0);
    part(arm, new THREE.SphereGeometry(0.08, 10, 8), SKIN, 0, -0.47, 0);
    torso.add(arm);
    return arm;
  };
  const armL = mkArm(1);
  const armR = mkArm(-1);

  // Club held in the right hand, hanging along the arm.
  const club = new THREE.Group();
  club.position.set(0, -0.47, 0);
  armR.add(club);
  part(club, new THREE.CylinderGeometry(0.02, 0.022, 1.0, 8), C.metalD, 0, -0.5, 0);
  part(club, new THREE.BoxGeometry(0.12, 0.07, 0.22), C.metal, 0, -1.0, 0.07);

  armL.rotation.z = 0.14;
  armR.rotation.z = -0.14;

  // Pose. wave: 0..1 (raise left arm and wave). swingT: seconds since the swing began, or negative.
  function pose({ wave = 0, swingT = -1, t = 0 } = {}) {
    // Idle breathing
    torso.position.y = 0.78 + Math.sin(t * 2.2) * 0.012;
    // Left arm wave
    const w = wave * (kickWobble(wave, t));
    armL.rotation.z = mix(0.14, 2.45 + Math.sin(t * 9.5) * 0.38, w);
    armL.rotation.x = mix(0, -0.25, w);
    // Right arm with the club
    let rx = -0.35;
    let torsoY = 0;
    let bodyZ = 0.14;
    if (swingT >= 0) {
      const wind = smooth(0, 0.3, swingT);
      const strike = smooth(0.3, 0.42, swingT);
      const settle = smooth(0.75, 1.25, swingT);
      rx = mix(mix(-0.35, 2.3, wind), -1.7, strike);
      rx = mix(rx, -0.35, settle);
      torsoY = mix(mix(0, -0.55, wind), 0.4, strike) * (1 - settle);
      bodyZ = 0;
    }
    armR.rotation.x = rx;
    torso.rotation.y = torsoY;
    torso.rotation.x = bodyZ * 0.0 + (swingT >= 0 ? mix(0, 0.18, smooth(0, 0.3, swingT)) * (1 - smooth(0.3, 0.55, swingT)) : 0);
  }
  function kickWobble(wave, t) {
    return 1;
  }
  pose({ t: 0 });

  return { group: g, pose, torso, head, armL, armR };
}

// ---------------------------------------------------------------- moles
// kind: 'foreman' | 'digger' | 'carrier' | 'wander'
export function makeMole(kind, opts = {}) {
  const g = new THREE.Group();
  const FUR = opts.fur || '#6e5a4d';
  const BELLY = '#c9a58c';
  const PAW = '#4e4038';
  const PINK = '#e8a08a';
  const d = kind === 'foreman' ? 1.12 : 0.98; // foreman is a bit bigger

  // Feet
  part(g, new THREE.BoxGeometry(0.17, 0.08, 0.28), PINK, 0.14 * d, 0.04, 0.05);
  part(g, new THREE.BoxGeometry(0.17, 0.08, 0.28), PINK, -0.14 * d, 0.04, 0.05);
  // Body
  part(g, new THREE.SphereGeometry(0.3, 16, 12), FUR, 0, 0.42 * d, 0, { s: [0.95 * d, 1.05 * d, 0.9 * d] });
  part(g, new THREE.SphereGeometry(0.2, 14, 10), BELLY, 0, 0.4 * d, 0.16 * d, { s: [0.82 * d, 1.0 * d, 0.5 * d] });
  // Tail
  part(g, new THREE.SphereGeometry(0.07, 8, 6), PAW, 0, 0.2, -0.27 * d);
  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.78 * d, 0.02);
  g.add(head);
  part(head, new THREE.SphereGeometry(0.2, 16, 12), FUR, 0, 0, 0, { s: [d, 0.95 * d, d] });
  const snout = part(head, new THREE.ConeGeometry(0.105 * d, 0.2 * d, 12), FUR, 0, -0.02, 0.22 * d, { rx: Math.PI / 2 });
  part(head, new THREE.SphereGeometry(0.055 * d, 10, 8), PINK, 0, -0.02, 0.33 * d);
  for (const sx of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.03, 8, 6), '#1d1a18', sx * 0.08 * d, 0.06, 0.165 * d);
    part(head, new THREE.SphereGeometry(0.011, 6, 4), '#ffffff', sx * 0.072 * d, 0.072, 0.188 * d, { cast: false });
    part(head, new THREE.BoxGeometry(0.07 * d, 0.012, 0.02), '#3a2f28', sx * 0.085 * d, -0.055, 0.185 * d, { rz: sx * 0.25 });
  }
  // Hard hat on some moles
  if (opts.hat !== false) {
    part(head, new THREE.SphereGeometry(0.212 * d, 16, 10), C.yellow, 0, 0.075 * d, 0, { s: [1, 0.62, 1] });
    part(head, new THREE.CylinderGeometry(0.25 * d, 0.25 * d, 0.03, 16), C.yellow, 0, 0.08 * d, 0);
    part(head, new THREE.BoxGeometry(0.1 * d, 0.035, 0.14 * d), C.orange, 0, 0.19 * d, 0);
  }
  // Paws
  const mkPaw = (side) => {
    const paw = new THREE.Group();
    paw.position.set(side * 0.27 * d, 0.5 * d, 0.06);
    part(paw, new THREE.SphereGeometry(0.12 * d, 12, 9), PAW, 0, 0, 0, { s: [0.9, 0.72, 1.12] });
    for (let i = -1; i <= 1; i++) {
      part(paw, new THREE.ConeGeometry(0.024, 0.09, 6), '#f4ead8', i * 0.065 * d, -0.02, 0.13 * d, { rx: Math.PI / 2 });
    }
    g.add(paw);
    return paw;
  };
  const pawL = mkPaw(1);
  const pawR = mkPaw(-1);
  pawL.rotation.z = 0.25;
  pawR.rotation.z = -0.25;

  // Cargo
  let cargo = null;
  if (opts.cargo === 'crate') {
    cargo = part(g, new THREE.BoxGeometry(0.36, 0.32, 0.34), C.wood, 0, 0.56 * d, 0.42);
    part(cargo, new THREE.BoxGeometry(0.38, 0.05, 0.36), C.woodDark, 0, 0.1, 0);
  } else if (opts.cargo === 'lantern') {
    cargo = new THREE.Group();
    cargo.position.set(0, 0.55 * d, 0.44);
    part(cargo, new THREE.BoxGeometry(0.16, 0.05, 0.16), C.dark, 0, 0.11, 0);
    part(cargo, new THREE.BoxGeometry(0.13, 0.18, 0.13), '#ffd27a', 0, 0, 0, { basic: true, cast: false });
    part(cargo, new THREE.BoxGeometry(0.18, 0.05, 0.18), C.dark, 0, -0.11, 0);
    g.add(cargo);
  } else if (kind === 'digger') {
    // A small shovel held in the right paw
    const shovel = new THREE.Group();
    shovel.position.set(0, 0, 0);
    part(shovel, new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6), C.wood, 0, -0.28, 0);
    part(shovel, new THREE.BoxGeometry(0.14, 0.2, 0.03), C.metalD, 0, -0.64, 0.03);
    pawR.add(shovel);
  }

  // Yellow exclamation mark floating above the foreman's head.
  let mark = null;
  if (kind === 'foreman') {
    mark = new THREE.Group();
    mark.position.set(0, 1.42, 0);
    part(mark, new THREE.BoxGeometry(0.11, 0.36, 0.11), '#ffe23f', 0, 0.16, 0, { basic: true, cast: false });
    part(mark, new THREE.BoxGeometry(0.13, 0.13, 0.13), '#ffe23f', 0, -0.16, 0, { basic: true, cast: false });
    g.add(mark);
  }

  return { group: g, head, pawL, pawR, mark, kind, scale: d };
}
