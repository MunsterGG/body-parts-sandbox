// Barnaby the head, his attachable body parts and the floating pickup models.
import * as THREE from 'three';

export const HEAD_R = 0.42;
export const EXT_NONE = 0;
export const EXT_TORSO = 1.24;
export const EXT_BODY = 1.7;

const C = {
  skin: '#f2b98a',
  skinDark: '#e5a678',
  nose: '#eda97f',
  blush: '#f18f86',
  hair: '#6b4226',
  eye: '#ffffff',
  pupil: '#22222e',
  mouth: '#a33b2e',
  shirt: '#19b5c9',
  shirtDark: '#1096a8',
  button: '#e8f8ff',
  pants: '#3b4a9c',
  shoe: '#e63946',
  sole: '#f4f1ea',
};

const matCache = new Map();
function mat(color) {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    m.userData.shared = true;
    matCache.set(color, m);
  }
  return m;
}
function partMat(color) {
  // Separate material so the head and parts can take light shadows nicely.
  return new THREE.MeshLambertMaterial({ color });
}

export function extFor(collected) {
  const torso = collected.has('torso');
  const legs = collected.has('legL') || collected.has('legR');
  if (legs || torso) return legs ? EXT_BODY : EXT_TORSO;
  return EXT_NONE;
}

function mesh(parent, geo, color, x = 0, y = 0, z = 0, opt = {}) {
  const m = new THREE.Mesh(geo, opt.own ? partMat(color) : mat(color));
  m.position.set(x, y, z);
  if (opt.scale) m.scale.set(opt.scale[0], opt.scale[1], opt.scale[2]);
  if (opt.rx) m.rotation.x = opt.rx;
  if (opt.ry) m.rotation.y = opt.ry;
  if (opt.rz) m.rotation.z = opt.rz;
  m.castShadow = true;
  m.receiveShadow = opt.receive === true;
  parent.add(m);
  return m;
}

function buildHead() {
  const g = new THREE.Group();
  const S = THREE.SphereGeometry;

  // Skull
  mesh(g, new S(HEAD_R, 26, 20), C.skin, 0, 0, 0, { own: true });

  // Ears
  mesh(g, new S(0.12, 12, 10), C.skin, 0.405, -0.02, 0, { scale: [0.55, 1.15, 0.9] });
  mesh(g, new S(0.12, 12, 10), C.skin, -0.405, -0.02, 0, { scale: [0.55, 1.15, 0.9] });

  for (const sx of [-1, 1]) {
    // Eyes
    mesh(g, new S(0.1, 14, 12), C.eye, sx * 0.145, 0.08, 0.352, { scale: [0.92, 1.18, 0.55] });
    mesh(g, new S(0.047, 10, 8), C.pupil, sx * 0.132, 0.078, 0.404);
    mesh(g, new S(0.016, 8, 6), C.eye, sx * 0.115, 0.1, 0.442);
    // Eyebrows
    mesh(g, new THREE.BoxGeometry(0.16, 0.036, 0.05), C.hair, sx * 0.15, 0.222, 0.362, { rz: -sx * 0.2 });
    // Blush
    mesh(g, new S(0.075, 10, 8), C.blush, sx * 0.262, -0.065, 0.305, { scale: [1, 0.68, 0.35] });
    // Moustache
    mesh(g, new S(0.09, 12, 8), C.hair, sx * 0.085, -0.088, 0.392, { scale: [1.08, 0.5, 0.5], rz: sx * 0.3 });
  }

  // Nose
  mesh(g, new S(0.088, 12, 10), C.nose, 0, -0.012, 0.408, { scale: [1, 0.95, 0.9], own: true });

  // Smile
  mesh(g, new THREE.TorusGeometry(0.105, 0.027, 8, 18, Math.PI), C.mouth, 0, -0.14, 0.375, { rz: Math.PI });

  // Hair cap and tufts
  mesh(g, new S(0.42, 18, 12), C.hair, 0, 0.2, -0.13, { scale: [0.97, 0.56, 0.9] });
  mesh(g, new S(0.16, 10, 8), C.hair, 0.02, 0.44, -0.02, { scale: [1.1, 0.8, 1.1], rz: 0.3 });
  mesh(g, new S(0.12, 10, 8), C.hair, -0.1, 0.43, 0.03, { scale: [1, 0.9, 1], rz: -0.2 });

  return g;
}

function torsoButtonY(gy) {
  // Put shirt buttons on the surface of the torso ellipsoid.
  return 0.243 * Math.sqrt(Math.max(0.05, 1 - (gy / 0.38) * (gy / 0.38)));
}

function buildBody() {
  const body = new THREE.Group();
  const S = THREE.SphereGeometry;
  const parts = {};

  // Torso (pivot at torso centre, y = -0.80 in head space)
  const torso = new THREE.Group();
  torso.position.set(0, -0.8, 0);
  mesh(torso, new S(0.5, 20, 14), C.shirt, 0, 0, 0, { scale: [0.68, 0.76, 0.48], own: true });
  mesh(torso, new THREE.CylinderGeometry(0.15, 0.19, 0.14, 12), C.skin, 0, 0.385, 0);
  for (const gy of [0.12, -0.03, -0.18]) {
    mesh(torso, new S(0.032, 8, 6), C.button, 0, gy, torsoButtonY(gy));
  }
  // Collar
  mesh(torso, new THREE.TorusGeometry(0.17, 0.045, 8, 16), C.shirtDark, 0, 0.345, 0, { rx: Math.PI / 2 });
  body.add(torso);
  parts.torso = torso;

  // Arms (pivot at shoulder)
  const armDefs = [
    ['armL', 1, 0.35],
    ['armR', -1, -0.35],
  ];
  for (const [key, side, px] of armDefs) {
    const arm = new THREE.Group();
    arm.position.set(px, -0.64, 0);
    arm.rotation.z = side * 0.18;
    mesh(arm, new S(0.165, 12, 10), C.shirt, 0, 0, 0, { scale: [1, 0.95, 0.95], own: true });
    mesh(arm, new THREE.CylinderGeometry(0.1, 0.092, 0.4, 10), C.skin, 0, -0.22, 0);
    mesh(arm, new S(0.13, 12, 10), C.skin, 0, -0.455, 0);
    arm.visible = false;
    body.add(arm);
    parts[key] = arm;
  }

  // Legs (pivot at hip)
  const legDefs = [
    ['legL', 0.17],
    ['legR', -0.17],
  ];
  for (const [key, px] of legDefs) {
    const leg = new THREE.Group();
    leg.position.set(px, -1.12, 0);
    mesh(leg, new THREE.CylinderGeometry(0.145, 0.13, 0.42, 10), C.pants, 0, -0.21, 0, { own: true });
    mesh(leg, new THREE.BoxGeometry(0.25, 0.15, 0.42), C.shoe, 0, -0.49, 0.07);
    mesh(leg, new THREE.BoxGeometry(0.26, 0.045, 0.44), C.sole, 0, -0.55, 0.07);
    leg.visible = false;
    body.add(leg);
    parts[key] = leg;
  }

  return { body, parts };
}

export function createPlayer(scene) {
  const group = new THREE.Group();
  const head = buildHead();
  const { body, parts } = buildBody();
  group.add(head, body);
  scene.add(group);

  return {
    group,
    head,
    body,
    parts,
    setPartVisible(key, visible) {
      const p = parts[key];
      if (p) p.visible = visible;
    },
  };
}

// A floating, display-sized model of one body part, centred on the origin.
export function makePickupVisual(key) {
  const g = new THREE.Group();
  const S = THREE.SphereGeometry;
  const m = (geo, color, x = 0, y = 0, z = 0, scale = null, rz = 0) => {
    const ms = new THREE.Mesh(geo, partMat(color));
    ms.position.set(x, y, z);
    if (scale) ms.scale.set(scale[0], scale[1], scale[2]);
    if (rz) ms.rotation.z = rz;
    ms.castShadow = true;
    g.add(ms);
    return ms;
  };

  if (key === 'torso') {
    m(new S(0.5, 20, 14), C.shirt, 0, 0, 0, [0.7, 0.78, 0.5]);
    m(new THREE.CylinderGeometry(0.15, 0.19, 0.14, 12), C.skin, 0, 0.39, 0);
    m(new THREE.TorusGeometry(0.17, 0.045, 8, 16), C.shirtDark, 0, 0.35, 0).rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) m(new S(0.17, 12, 10), C.shirt, sx * 0.33, 0.17, 0, [0.85, 1, 0.95]);
  } else if (key === 'armL' || key === 'armR') {
    const side = key === 'armL' ? 1 : -1;
    const inner = new THREE.Group();
    inner.rotation.z = side * 0.5;
    g.add(inner);
    const m2 = (geo, color, x = 0, y = 0, z = 0, scale = null) => {
      const ms = new THREE.Mesh(geo, partMat(color));
      ms.position.set(x, y, z);
      if (scale) ms.scale.set(scale[0], scale[1], scale[2]);
      ms.castShadow = true;
      inner.add(ms);
    };
    m2(new S(0.17, 12, 10), C.shirt, 0, 0.2, 0, [0.95, 1, 0.95]);
    m2(new THREE.CylinderGeometry(0.1, 0.092, 0.42, 10), C.skin, 0, -0.04, 0);
    m2(new S(0.13, 12, 10), C.skin, 0, -0.3, 0);
  } else {
    // Leg
    const inner = new THREE.Group();
    inner.rotation.z = key === 'legL' ? 0.18 : -0.18;
    g.add(inner);
    const m2 = (geo, color, x = 0, y = 0, z = 0, rz = 0) => {
      const ms = new THREE.Mesh(geo, partMat(color));
      ms.position.set(x, y, z);
      ms.rotation.z = rz;
      ms.castShadow = true;
      inner.add(ms);
    };
    m2(new THREE.CylinderGeometry(0.15, 0.135, 0.46, 10), C.pants, 0, 0.1, 0);
    m2(new THREE.BoxGeometry(0.27, 0.16, 0.44), C.shoe, 0, -0.2, 0.08);
    m2(new THREE.BoxGeometry(0.28, 0.05, 0.46), C.sole, 0, -0.285, 0.08);
  }
  return g;
}
