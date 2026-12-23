// Barnaby the head. He is the only playable character.
import * as THREE from 'three';

export const HEAD_R = 0.42;

const C = {
  skin: '#f2b98a', nose: '#eda97f', blush: '#f18f86', hair: '#6b4226',
  eye: '#ffffff', pupil: '#22222e', mouth: '#a33b2e',
};

function mesh(parent, geo, color, x = 0, y = 0, z = 0, opt = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  if (opt.scale) m.scale.set(opt.scale[0], opt.scale[1], opt.scale[2]);
  if (opt.rx) m.rotation.x = opt.rx;
  if (opt.ry) m.rotation.y = opt.ry;
  if (opt.rz) m.rotation.z = opt.rz;
  m.castShadow = true;
  parent.add(m);
  return m;
}

function buildHead() {
  const g = new THREE.Group();
  const S = THREE.SphereGeometry;

  // Skull
  mesh(g, new S(HEAD_R, 26, 20), C.skin);
  // Ears
  mesh(g, new S(0.12, 12, 10), C.skin, 0.405, -0.02, 0, { scale: [0.55, 1.15, 0.9] });
  mesh(g, new S(0.12, 12, 10), C.skin, -0.405, -0.02, 0, { scale: [0.55, 1.15, 0.9] });

  for (const sx of [-1, 1]) {
    mesh(g, new S(0.1, 14, 12), C.eye, sx * 0.145, 0.08, 0.352, { scale: [0.92, 1.18, 0.55] });
    mesh(g, new S(0.047, 10, 8), C.pupil, sx * 0.132, 0.078, 0.404);
    mesh(g, new S(0.016, 8, 6), C.eye, sx * 0.115, 0.1, 0.442);
    mesh(g, new THREE.BoxGeometry(0.16, 0.036, 0.05), C.hair, sx * 0.15, 0.222, 0.362, { rz: -sx * 0.2 });
    mesh(g, new S(0.075, 10, 8), C.blush, sx * 0.262, -0.065, 0.305, { scale: [1, 0.68, 0.35] });
    mesh(g, new S(0.09, 12, 8), C.hair, sx * 0.085, -0.088, 0.392, { scale: [1.08, 0.5, 0.5], rz: sx * 0.3 });
  }

  // Nose and smile
  mesh(g, new S(0.088, 12, 10), C.nose, 0, -0.012, 0.408, { scale: [1, 0.95, 0.9] });
  mesh(g, new THREE.TorusGeometry(0.105, 0.027, 8, 18, Math.PI), C.mouth, 0, -0.14, 0.375, { rz: Math.PI });

  // Hair cap and tufts
  mesh(g, new S(0.42, 18, 12), C.hair, 0, 0.2, -0.13, { scale: [0.97, 0.56, 0.9] });
  mesh(g, new S(0.16, 10, 8), C.hair, 0.02, 0.44, -0.02, { scale: [1.1, 0.8, 1.1], rz: 0.3 });
  mesh(g, new S(0.12, 10, 8), C.hair, -0.1, 0.43, 0.03, { scale: [1, 0.9, 1], rz: -0.2 });

  return g;
}

export function createPlayer(scene) {
  const group = new THREE.Group();
  const head = buildHead();
  group.add(head);
  scene.add(group);
  return { group, head };
}
