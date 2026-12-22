// Tumbleweed Park: playground, park, colliders, surfaces and the hidden body parts.
import * as THREE from 'three';
import { makePickupVisual } from './player.js';

export const PARK_HALF = 32;

export const PART_DEFS = [
  { key: 'torso', label: 'Torso', x: -4.5, y: 0.94, z: 5.2, groundY: 0.14 },
  { key: 'armL', label: 'Left Arm', x: 1.55, y: 1.06, z: 9.0, groundY: 0.0 },
  { key: 'armR', label: 'Right Arm', x: 18.2, y: 1.22, z: 26.4, groundY: 0.68 },
  { key: 'legL', label: 'Left Leg', x: -17.6, y: 0.98, z: 20.0, groundY: 0.0 },
  { key: 'legR', label: 'Right Leg', x: 17.25, y: 1.28, z: -20.0, groundY: 0.82 },
];

const C = {
  grass: '#7fc65e', grass2: '#74b955', path: '#e6cf9f', sand: '#f1d690', sandDark: '#d9b56b',
  wood: '#bd7f49', woodDark: '#8a5a2f', woodLight: '#d9a25f', woodPale: '#ecd3a3',
  red: '#e63946', yellow: '#ffc93c', blue: '#2a7de1', sky: '#4fb3e8', teal: '#22b8a6',
  orange: '#ff8c42', pink: '#ff6fa5', purple: '#9b6be0', white: '#ffffff',
  green: '#3f9c4a', greenD: '#2e7d45', greenL: '#63b85a', greenXL: '#86cf6a',
  metal: '#c7cfd6', metalD: '#8f9aa5', dark: '#4a4f57',
  water: '#4fb3e8', waterL: '#83d3f6', rock: '#a3abb4', rockD: '#828c96',
  lamp: '#fff3c4',
};

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  cone4: new THREE.ConeGeometry(0.5, 1, 4),
  cone: new THREE.ConeGeometry(0.5, 1, 12),
  sph: new THREE.SphereGeometry(0.5, 12, 9),
  leaf: new THREE.SphereGeometry(0.5, 7, 5),
  rock: new THREE.DodecahedronGeometry(0.5, 0),
  oct: new THREE.OctahedronGeometry(0.5, 0),
};

const matCache = new Map();
function mat(color, opts) {
  const key = opts ? color + '|' + JSON.stringify(opts) : color;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
    matCache.set(key, m);
  }
  return m;
}

// Collects thousands of small primitives into a handful of InstancedMeshes.
class Builder {
  constructor(scene) {
    this.scene = scene;
    this.batches = new Map();
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }
  add(geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    const flat = geo === 'leaf';
    const key = geo + '|' + color;
    let b = this.batches.get(key);
    if (!b) {
      b = { geo: G[geo], color, flat, mats: [] };
      this.batches.set(key, b);
    }
    this._e.set(rx, ry, rz, 'XYZ');
    this._q.setFromEuler(this._e);
    this._p.set(x, y, z);
    this._s.set(sx, sy, sz);
    this._m.compose(this._p, this._q, this._s);
    b.mats.push(this._m.clone());
  }
  box(color, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    this.add('box', color, x, y, z, sx, sy, sz, rx, ry, rz);
  }
  cyl(color, x, y, z, d, h, rx = 0, ry = 0, rz = 0, geo = 'cyl') {
    this.add(geo, color, x, y, z, d, h, d, rx, ry, rz);
  }
  sph(color, x, y, z, d, sy = d, sz = d, rx = 0, ry = 0, rz = 0) {
    this.add('sph', color, x, y, z, d, sy, sz, rx, ry, rz);
  }
  leaf(color, x, y, z, d, sy = d, sz = d, ry = 0) {
    this.add('leaf', color, x, y, z, d, sy, sz, 0, ry, 0);
  }
  build() {
    for (const b of this.batches.values()) {
      const material = new THREE.MeshLambertMaterial({ color: b.color, flatShading: b.flat });
      const im = new THREE.InstancedMesh(b.geo, material, b.mats.length);
      for (let i = 0; i < b.mats.length; i++) im.setMatrixAt(i, b.mats[i]);
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      this.scene.add(im);
    }
  }
}

function beam(scene, color, x1, y1, z1, x2, y2, z2, r = 0.06) {
  const a = new THREE.Vector3(x1, y1, z1);
  const c = new THREE.Vector3(x2, y2, z2);
  const len = a.distanceTo(c);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat(color));
  m.position.copy(a).add(c).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
  m.castShadow = true;
  scene.add(m);
  return m;
}

// ---------- sign textures ----------
function makeSignTexture(lines) {
  const w = 512;
  const h = 256;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#fdf3d7';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8a5a2f';
  g.lineWidth = 16;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = i === 0 ? 62 : 44;
    g.font = `${i === 0 ? 900 : 700} ${size}px "Trebuchet MS", Verdana, Arial, sans-serif`;
    g.fillStyle = i === 0 ? '#7a3f14' : '#4a2f16';
    g.fillText(ln, w / 2, (h * (i + 1)) / (n + 1) + (i === 0 ? -2 : 4));
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeArchTexture(text) {
  const w = 1024;
  const h = 160;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#fdf3d7';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8a5a2f';
  g.lineWidth = 14;
  g.strokeRect(7, 7, w - 14, h - 14);
  g.fillStyle = '#c1121f';
  g.font = '900 100px "Trebuchet MS", Verdana, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 6);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------- world ----------
export function buildWorld(scene) {
  const circles = [];
  const boxes = [];
  const surfaces = [];
  const swings = [];
  const b = new Builder(scene);

  const circle = (x, z, r) => circles.push({ x, z, r });
  const boxCol = (x1, x2, z1, z2) => boxes.push({ x1, x2, z1, z2 });

  // ===== ground and sky =====
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), mat(C.grass));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Soft colour patches so the lawn is not one flat green
  const patchGeo = new THREE.CircleGeometry(1, 24);
  const patchMat = new THREE.MeshLambertMaterial({ color: C.grass2, transparent: true, opacity: 0.55, depthWrite: false });
  const patches = [
    [9, 19, 7, 4.5], [-12, 25, 8, 5], [24, -8, 6, 4], [-24, -18, 7, 5], [14, 27, 5, 3.5],
    [-26, 8, 6, 4], [4, -26, 7, 4], [-6, -18, 4, 3], [26, 12, 4.5, 3], [-16, -4, 4, 3],
  ];
  for (const [px, pz, sx, sz] of patches) {
    const p = new THREE.Mesh(patchGeo, patchMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(px, 0.012, pz);
    p.scale.set(sx, sz, 1);
    scene.add(p);
  }

  // Clouds
  const cloudDefs = [
    [-18, 34, -22, 1.0], [10, 38, -34, 1.3], [26, 35, 6, 0.9], [-30, 37, 14, 1.2],
    [4, 40, 30, 1.1], [-8, 33, -4, 0.8], [32, 39, -22, 1.0], [-36, 36, -12, 1.0],
  ];
  for (const [cx, cy, cz, s] of cloudDefs) {
    b.leaf(C.white, cx, cy, cz, 8 * s, 2.6 * s, 4.6 * s, 0.3);
    b.leaf(C.white, cx + 3.4 * s, cy - 0.3 * s, cz + 0.8 * s, 5.4 * s, 2.4 * s, 3.8 * s, 1.1);
    b.leaf(C.white, cx - 3.2 * s, cy - 0.4 * s, cz - 0.6 * s, 5 * s, 2.1 * s, 3.6 * s, 2.0);
  }

  // ===== paths =====
  const path = (x, z, sx, sz) => b.box(C.path, x, 0.03, z, sx, 0.06, sz);
  path(0, 22, 2.3, 20);      // south gate to park edge
  path(0, -22, 2.3, 20);     // north gate to park edge
  path(23, 0, 18, 2.3);      // east gate to park edge
  path(7.5, 17, 31, 2.2);    // cross path: oak tree to the pond
  path(0, -16, 44, 2.2);     // north grove path
  // stepping stones from the gate to the playground gate (inside the fence)
  for (let i = 0; i < 4; i++) {
    b.cyl(C.path, 0, 0.035, 10.9 - i * 1.15, 1.25, 0.05, 0, 0.37 * i);
  }
  b.box(C.path, 0, 0.03, 13.4, 3.4, 0.06, 2.4); // apron between the gates

  // ===== playground fence =====
  const PG = { x1: -14, x2: 14, z1: -12, z2: 12 };
  const fenceOpt = {
    h: 1.06, postEvery: 1.9, railHeights: [0.38, 0.86],
    postColor: C.woodDark, railColor: C.woodLight, picketColor: C.wood, pickets: true,
  };
  function fenceRun(x1, z1, x2, z2, opt) {
    const h = opt.h;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const L = Math.hypot(dx, dz);
    if (L < 0.05) return;
    const ux = dx / L;
    const uz = dz / L;
    const ry = Math.atan2(-uz, ux);
    const nx = -uz;
    const nz = ux;
    const posts = Math.max(1, Math.round(L / opt.postEvery));
    for (let i = 0; i <= posts; i++) {
      const t = (L * i) / posts;
      b.box(opt.postColor, x1 + ux * t, h / 2 + 0.04, z1 + uz * t, 0.16, h + 0.08, 0.16, ry);
    }
    for (const rh of opt.railHeights) {
      b.box(opt.railColor, (x1 + x2) / 2, rh, (z1 + z2) / 2, L, 0.085, 0.075, ry);
    }
    if (opt.pickets) {
      const n = Math.max(1, Math.floor(L / 0.36));
      for (let i = 1; i < n; i++) {
        const t = (L * i) / n;
        b.box(opt.picketColor, x1 + ux * t + nx * 0.05, h * 0.56, z1 + uz * t + nz * 0.05, 0.155, h * 0.9, 0.05, ry);
      }
    }
  }
  const GATE = 1.8;
  // south side (z = 12) with gate
  fenceRun(PG.x1, PG.z2, -GATE, PG.z2, fenceOpt);
  fenceRun(GATE, PG.z2, PG.x2, PG.z2, fenceOpt);
  boxCol(PG.x1 - 0.2, -GATE, PG.z2 - 0.14, PG.z2 + 0.16);
  boxCol(GATE, PG.x2 + 0.2, PG.z2 - 0.14, PG.z2 + 0.16);
  // north side (z = -12) with gate
  fenceRun(PG.x1, PG.z1, -GATE, PG.z1, fenceOpt);
  fenceRun(GATE, PG.z1, PG.x2, PG.z1, fenceOpt);
  boxCol(PG.x1 - 0.2, -GATE, PG.z1 - 0.16, PG.z1 + 0.14);
  boxCol(GATE, PG.x2 + 0.2, PG.z1 - 0.16, PG.z1 + 0.14);
  // west side (x = -14)
  fenceRun(PG.x1, PG.z1, PG.x1, PG.z2, fenceOpt);
  boxCol(PG.x1 - 0.16, PG.x1 + 0.14, PG.z1 - 0.15, PG.z2 + 0.15);
  // east side (x = 14) with gate
  fenceRun(PG.x2, PG.z1, PG.x2, -GATE, fenceOpt);
  fenceRun(PG.x2, GATE, PG.x2, PG.z2, fenceOpt);
  boxCol(PG.x2 - 0.14, PG.x2 + 0.16, PG.z1 - 0.15, -GATE);
  boxCol(PG.x2 - 0.14, PG.x2 + 0.16, GATE, PG.z2 + 0.15);

  // playground arch sign over the south gate
  for (const sx of [-2.15, 2.15]) {
    b.box(C.woodDark, sx, 1.65, PG.z2, 0.2, 3.3, 0.2);
    circle(sx, PG.z2, 0.17);
  }
  b.box(C.wood, 0, 3.38, PG.z2, 5.1, 0.72, 0.18);
  b.box(C.red, 0, 3.8, PG.z2, 5.4, 0.12, 0.3);
  const archTex = makeArchTexture('PLAYGROUND');
  for (const [zz, ry] of [[PG.z2 + 0.1, 0], [PG.z2 - 0.1, Math.PI]]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.64), new THREE.MeshBasicMaterial({ map: archTex }));
    face.position.set(0, 3.38, zz);
    face.rotation.y = ry;
    scene.add(face);
  }

  // ===== park boundary fence =====
  const parkOpt = {
    h: 1.15, postEvery: 2.4, railHeights: [0.45, 0.95],
    postColor: C.woodDark, railColor: C.wood, pickets: false,
  };
  const B = PARK_HALF;
  fenceRun(-B, -B, B, -B, parkOpt);
  fenceRun(-B, B, B, B, parkOpt);
  fenceRun(-B, -B, -B, B, parkOpt);
  fenceRun(B, -B, B, B, parkOpt);

  // ===== slide tower (start) =====
  {
    const x1 = -9.2, x2 = -6.0, z1 = -4.6, z2 = -1.6, top = 2.4, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    // Four tall capped posts (no roof, so the follow camera behind the slide keeps a clear view)
    for (const px of [x1, x2]) for (const pz of [z1, z2]) {
      b.box(C.woodDark, px, 1.65, pz, 0.17, 3.3, 0.17);
      b.add('cone', C.red, px, 3.47, pz, 0.38, 0.34, 0.38);
      b.sph(C.yellow, px, 3.7, pz, 0.16);
      circle(px, pz, 0.19);
    }
    // flag on the back corner post
    b.cyl(C.metalD, x1, 4.05, z1, 0.05, 0.95);
    b.box(C.yellow, x1 + 0.28, 4.32, z1, 0.52, 0.3, 0.04);
    b.box(C.wood, cx, top - 0.09, cz, 3.3, 0.18, 3.1);            // platform
    b.box(C.woodLight, cx + 1.3, top - 0.09, cz, 0.1, 0.2, 3.1);  // edge trim
    // colourful safety panels (also solid walls)
    b.box(C.teal, x1 + 0.06, 1.42, cz, 0.07, 1.62, 2.86);
    b.box(C.red, cx, 1.42, z1 + 0.06, 3.02, 1.62, 0.07);
    b.box(C.blue, cx, 1.42, z2 - 0.06, 3.02, 1.62, 0.07);
    boxCol(x1 - 0.06, x1 + 0.14, z1 - 0.05, z2 + 0.05);
    boxCol(x1, x2, z1 - 0.05, z1 + 0.14);
    boxCol(x1, x2, z2 - 0.14, z2 + 0.05);
    // little round windows on the panels
    for (const px of [-8.3, -6.9]) {
      b.cyl(C.white, px, 1.5, z1 + 0.01, 0.5, 0.05, Math.PI / 2, 0, 0);
      b.cyl(C.white, px, 1.5, z2 - 0.01, 0.5, 0.05, Math.PI / 2, 0, 0);
    }
    // ladder on the north side
    for (const px of [-7.95, -7.25]) b.box(C.metal, px, 1.3, z1 - 0.04, 0.06, 2.6, 0.06);
    for (let i = 0; i < 8; i++) b.cyl(C.metal, -7.6, 0.25 + i * 0.28, z1 - 0.04, 0.045, 0.7, 0, 0, Math.PI / 2);
    // surfaces
    surfaces.push({ x1, x2, z1, z2, y1: top, y2: top });
  }

  // slide chute
  {
    const x1 = -6.0, y1 = 2.4, x2 = -1.3, y2 = 0.06, zc = -3.1, w = 1.02;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ang = Math.atan2(y1 - y2, x2 - x1);
    const slide = new THREE.Group();
    slide.position.set((x1 + x2) / 2, (y1 + y2) / 2, zc);
    slide.rotation.z = -ang;
    scene.add(slide);
    const add = (geo, color, x, y, z, cast = true) => {
      const m = new THREE.Mesh(geo, mat(color));
      m.position.set(x, y, z);
      m.castShadow = cast;
      m.receiveShadow = true;
      slide.add(m);
      return m;
    };
    add(new THREE.BoxGeometry(len + 0.08, 0.09, w), C.yellow, 0, -0.045, 0);
    for (const sz of [-1, 1]) add(new THREE.BoxGeometry(len + 0.12, 0.25, 0.09), C.blue, 0, 0.085, sz * (w / 2 + 0.03));
    for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.14, 0.02, w - 0.16), C.orange, i * 0.95, 0.008, 0, false);
    // flat run-out at the bottom
    b.box(C.yellow, -0.82, 0.045, zc, 1.0, 0.06, w, 0.02);
    surfaces.push({ x1: -6.0, x2: -1.3, z1: zc - 0.52, z2: zc + 0.52, y1: 2.4, y2: 0.06 });
  }

  // ===== swings =====
  {
    const sx1 = 5.0, sx2 = 10.0, sz = -4.5, beamY = 2.72;
    b.box(C.wood, (sx1 + sx2) / 2, beamY, sz, sx2 - sx1 + 0.7, 0.2, 0.16);
    for (const ax of [sx1, sx2]) {
      for (const lz of [-0.85, 0.85]) {
        beam(scene, C.woodDark, ax, beamY - 0.06, sz, ax, 0, sz + lz, 0.085);
        circle(ax, sz + lz, 0.16);
      }
      b.box(C.metalD, ax, 0.55, sz, 0.1, 0.1, 0.62);
    }
    const seatCols = [C.red, C.blue, C.yellow];
    [6.4, 8.2].forEach((x, i) => {
      const g = new THREE.Group();
      g.position.set(x, beamY - 0.08, sz);
      scene.add(g);
      for (const cx of [-0.25, 0.25]) {
        const chain = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.86, 0.035), mat(C.metalD));
        chain.position.set(cx, -0.93, 0);
        chain.castShadow = true;
        g.add(chain);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.28), mat(seatCols[i]));
      seat.position.set(0, -1.9, 0);
      seat.castShadow = true;
      g.add(seat);
      swings.push({ g, phase: i * 1.7 });
    });
  }

  // ===== climbing arch =====
  {
    const cx = 8.5, zs = [3.2, 4.2, 5.2], cols = [C.red, C.yellow, C.blue], R = 1.6;
    zs.forEach((z, i) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(R, 0.08, 8, 30, Math.PI), mat(cols[i]));
      arch.position.set(cx, 0, z);
      arch.castShadow = true;
      scene.add(arch);
      circle(cx - R, z, 0.14);
      circle(cx + R, z, 0.14);
    });
    beam(scene, C.metal, cx, R + 0.06, zs[0] - 0.05, cx, R + 0.06, zs[2] + 0.05, 0.055);
    const hx = R * Math.cos(Math.PI / 6);
    for (const sx of [-1, 1]) {
      beam(scene, C.teal, cx + sx * hx, R * 0.5, zs[0], cx + sx * hx, R * 0.5, zs[2], 0.05);
    }
    // little flags on top
    for (let i = 0; i < 3; i++) {
      b.box(C.white, cx, R + 0.32 + i * 0.02, zs[i], 0.04, 0.34, 0.04);
      b.box(cols[i], cx + 0.17, R + 0.42, zs[i], 0.3, 0.18, 0.03);
    }
  }

  // ===== spring rider (little duck) =====
  {
    const x = 1.4, z = 0.9;
    b.cyl(C.dark, x, 0.03, z, 0.62, 0.06);
    for (let i = 0; i < 4; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 6, 14), mat(C.metalD));
      coil.rotation.x = Math.PI / 2;
      coil.position.set(x, 0.12 + i * 0.1, z);
      scene.add(coil);
    }
    const rbody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), mat(C.orange));
    rbody.position.set(x, 0.66, z + 0.06);
    rbody.scale.set(0.85, 0.8, 1.05);
    rbody.rotation.x = -0.25;
    rbody.castShadow = true;
    scene.add(rbody);
    const rhead = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), mat(C.orange));
    rhead.position.set(x, 0.98, z + 0.3);
    rhead.castShadow = true;
    scene.add(rhead);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.2, 10), mat(C.yellow));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(x, 0.95, z + 0.52);
    scene.add(beak);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mat('#22222e'));
      eye.position.set(x + sx * 0.105, 1.04, z + 0.43);
      scene.add(eye);
      b.box(C.yellow, x + sx * 0.22, 0.66, z - 0.02, 0.24, 0.05, 0.3, 0, 0, sx * 0.5);
    }
    b.box(C.pink, x + 0.29, 0.68, z + 0.1, 0.1, 0.08, 0.36);
    circle(x, z, 0.42);
  }

  // ===== sandbox =====
  {
    const cx = -4.5, cz = 5.2, half = 2.3;
    b.box(C.sand, cx, 0.07, cz, half * 2 - 0.36, 0.14, half * 2 - 0.36);
    // wooden frame
    b.box(C.wood, cx, 0.11, cz - half + 0.11, half * 2, 0.22, 0.22);
    b.box(C.wood, cx, 0.11, cz + half - 0.11, half * 2, 0.22, 0.22);
    b.box(C.wood, cx - half + 0.11, 0.11, cz, 0.22, 0.22, half * 2 - 0.44);
    b.box(C.wood, cx + half - 0.11, 0.11, cz, 0.22, 0.22, half * 2 - 0.44);
    // corner seats
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box(C.woodLight, cx + sx * (half - 0.1), 0.3, cz + sz * (half - 0.1), 0.42, 0.07, 0.42, Math.PI / 4);
    }
    surfaces.push({ x1: cx - half + 0.2, x2: cx + half - 0.2, z1: cz - half + 0.2, z2: cz + half - 0.2, y1: 0.14, y2: 0.14 });
    // sandcastle
    const tx = cx - 1.45, tz = cz + 1.05;
    b.cyl(C.sandDark, tx, 0.27, tz, 0.66, 0.26, 0, 0, 0, 'cyl6');
    b.cyl(C.sandDark, tx, 0.6, tz, 0.4, 0.42, 0, 0.5, 0, 'cyl6');
    b.add('cone4', C.sandDark, tx, 0.97, tz, 0.5, 0.34, 0.5, 0, Math.PI / 4, 0);
    b.box(C.metalD, tx, 1.25, tz, 0.035, 0.3, 0.035);
    b.box(C.red, tx + 0.13, 1.34, tz, 0.24, 0.14, 0.025);
    for (const [ox, oz] of [[-0.78, -0.62], [0.78, -0.62], [-0.78, 0.62], [0.78, 0.62]]) {
      b.cyl(C.sandDark, tx + ox, 0.36, tz + oz, 0.26, 0.44, 0, 0.3, 0, 'cyl6');
    }
    // bucket
    b.cyl(C.red, cx + 1.35, 0.27, cz + 1.3, 0.36, 0.28);
    b.cyl(C.blue, cx + 1.35, 0.42, cz + 1.3, 0.3, 0.04);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 14, Math.PI), mat(C.metalD));
    handle.position.set(cx + 1.35, 0.42, cz + 1.3);
    scene.add(handle);
  }

  // ===== benches =====
  function addBench(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    const ib = (color, px, py, pz, sx, sy, sz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat(color));
      m.position.set(px, py, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    };
    ib(C.wood, 0, 0.47, 0, 1.9, 0.08, 0.52);
    ib(C.wood, 0, 0.84, -0.25, 1.9, 0.44, 0.08);
    ib(C.woodLight, 0, 1.08, -0.25, 1.96, 0.08, 0.12);
    ib(C.woodLight, 0, 0.88, -0.25, 1.96, 0.035, 0.1);
    for (const px of [-0.8, 0.8]) {
      ib(C.dark, px, 0.235, 0.17, 0.08, 0.47, 0.08);
      ib(C.dark, px, 0.235, -0.2, 0.08, 0.47, 0.08);
      ib(C.dark, px, 0.64, -0.02, 0.09, 0.06, 0.5);
      ib(C.dark, px, 0.72, -0.24, 0.07, 0.44, 0.07);
    }
    // AABB for the rotated bench
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const hx = 0.95 * c + 0.32 * s + 0.02;
    const hz = 0.95 * s + 0.32 * c + 0.02;
    boxCol(x - hx, x + hx, z - hz, z + hz);
  }
  addBench(1.8, 9.0, 0);                 // inside playground, east of the gate (Left Arm)
  addBench(-10.8, 7.5, Math.PI / 2);     // inside playground, west side
  addBench(16.8, 18.7, 0.835);           // by the pond
  addBench(-22.5, 16.0, Math.PI / 2);    // along the cross path

  // ===== signs =====
  function addSign(x, z, rotY, lines) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    for (const px of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12), mat(C.woodDark));
      post.position.set(px, 1.15, 0);
      post.castShadow = true;
      g.add(post);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.08), mat(C.wood));
    board.position.set(0, 1.95, 0);
    board.castShadow = true;
    g.add(board);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.52, 1.22), new THREE.MeshBasicMaterial({ map: makeSignTexture(lines) }));
    face.position.set(0, 1.95, 0.045);
    g.add(face);
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    for (const px of [-0.95, 0.95]) circle(x + px * c, z - px * s, 0.15);
  }
  addSign(2.95, 11.1, 0, ['Lost your bits?', 'Sandbox ↖  Swings ↗', 'Climbing arch ↗']);
  addSign(-2.9, 14.9, 0, ['Tumbleweed Park', 'Pond →   Grove ↑', 'Big Oak Tree ↙']);

  // ===== trees =====
  function addTree(x, z, s, big) {
    b.cyl(C.woodDark, x, 1.2 * s, z, 0.62 * s, 2.4 * s);
    b.cyl(C.wood, x, 1.25 * s, z, 0.46 * s, 2.4 * s);
    const cols = [C.green, C.greenD, C.greenL];
    const blobs = big
      ? [[0, 3.5, 0, 3.6], [-1.5, 2.9, 0.5, 2.5], [1.4, 3.0, -0.4, 2.6], [0.2, 4.8, 0.3, 2.4], [-0.5, 3.1, -1.4, 2.3], [0.6, 3.0, 1.4, 2.3], [0.9, 4.1, -1.0, 2.0]]
      : [[0, 3.3, 0, 2.5], [-0.85, 2.75, 0.35, 1.8], [0.8, 2.8, -0.3, 1.85], [0.1, 4.15, 0.15, 1.6]];
    blobs.forEach((bl, i) => b.leaf(cols[i % 3], x + bl[0] * s, bl[1] * s, z + bl[2] * s, bl[4 - 1] * s, bl[3] * s * 0.86, bl[3] * s, i * 1.3));
    circle(x, z, (big ? 0.56 : 0.36) * s + 0.08);
  }
  const trees = [
    [-18.2, -7, 1.0], [-18.8, 3, 1.1], [-17.6, 10.2, 0.95], [17.8, -9, 1.0], [18.2, 9.6, 1.05],
    [7.2, -20.6, 1.0], [-24, 9, 1.1], [-25.5, -9, 1.0], [-12, 22.6, 0.95], [8, 22, 1.05],
    [12, 27, 1.0], [-8, -25, 1.05], [9, -25.5, 1.0], [25.5, -12, 1.1], [26.5, -25, 1.0],
    [27.5, 7.5, 1.0], [-26, 26.5, 1.05], [-27.5, -22.5, 1.0], [26.5, 29, 0.95], [29.5, 12.5, 0.9],
    [13.5, -29, 1.0], [-14, -29.5, 1.0], [-29.5, 14.5, 0.95], [4.6, 28.8, 0.9], [-4.4, -28.6, 0.9],
    [-29, -3, 0.95], [29, -17.5, 0.95],
  ];
  for (const [x, z, s] of trees) addTree(x, z, s, false);
  addTree(-19, 20.8, 1.65, true); // the big oak tree

  // far tree line outside the park for a fuller horizon
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + 0.13;
    const r = 43 + (i % 3) * 4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 2.6 + (i % 4) * 0.45;
    b.cyl(C.woodDark, x, 1.4 * s, z, 0.5 * s, 2.8 * s);
    b.leaf(i % 2 ? C.greenD : C.green, x, 3.6 * s, z, 3.8 * s, 3.4 * s, 3.8 * s, i);
    b.leaf(i % 3 ? C.green : C.greenL, x + 1.1 * s, 3.0 * s, z + 0.4 * s, 2.6 * s, 2.3 * s, 2.6 * s, i * 2);
  }

  // ===== bushes =====
  const bushes = [
    [-15.3, -13.2, 1.0], [-15.3, 13.4, 0.95], [15.3, -13.3, 1.0], [15.3, 13.3, 0.95],
    [-20.5, 6, 0.9], [20.3, -3.6, 0.9], [-4, 22, 1.0], [12, 20.5, 0.85], [-22, -15.5, 0.9],
    [22, -24, 0.9], [29.5, -6, 0.8], [-29.5, -6, 0.85], [6.5, 14.2, 0.8], [-7.5, -20, 0.85],
    [23.5, 13.5, 0.9], [-23, 28, 0.95], [17, -6.5, 0.8],
  ];
  for (const [bx, bz, s] of bushes) {
    b.leaf(C.greenD, bx, 0.45 * s, bz, 1.7 * s, 1.25 * s, 1.6 * s, bx);
    b.leaf(C.green, bx + 0.55 * s, 0.4 * s, bz + 0.25 * s, 1.25 * s, 1.05 * s, 1.2 * s, bz);
    b.leaf(C.greenL, bx - 0.5 * s, 0.36 * s, bz - 0.3 * s, 1.1 * s, 0.95 * s, 1.1 * s, bx + bz);
  }

  // ===== flower beds =====
  const flowerCols = [C.pink, C.yellow, C.white, C.purple, C.red, C.orange];
  const beds = [[-10, 20.5], [10.8, 13.6], [22.5, -10], [-21.5, -8.5], [6, 25], [-6, -24], [-26, 20], [24, -3.5]];
  beds.forEach(([fx, fz], bi) => {
    // dirt circle under the flowers
    b.cyl('#9a7a4f', fx, 0.018, fz, 3.4, 0.03, 0, 0, 0, 'cyl');
    for (let i = 0; i < 14; i++) {
      const a = i * 2.399 + bi;
      const r = 0.25 + (i / 14) * 1.35;
      const x = fx + Math.cos(a) * r;
      const z = fz + Math.sin(a) * r;
      const hgt = 0.26 + (i % 3) * 0.06;
      b.box(C.greenD, x, 0.03 + hgt / 2, z, 0.045, hgt, 0.045);
      const col = flowerCols[(i + bi) % flowerCols.length];
      b.sph(col, x, 0.06 + hgt, z, 0.2 + (i % 2) * 0.05);
      b.sph(C.yellow, x, 0.075 + hgt, z, 0.085);
    }
  });

  // ===== lamps =====
  const lamps = [
    [2.0, 14.2], [-1.9, 22.6], [2.0, 28.4], [-1.9, -14.4], [1.9, -22.6], [-1.9, -28.6],
    [15.4, 1.9], [22, -1.9], [29.4, 1.9],
  ];
  for (const [lx, lz] of lamps) {
    b.cyl(C.dark, lx, 0.16, lz, 0.36, 0.32);
    b.cyl(C.dark, lx, 1.75, lz, 0.16, 3.3);
    b.cyl(C.dark, lx, 3.44, lz, 0.5, 0.08);
    b.add('cone', C.dark, lx, 3.84, lz, 0.72, 0.34, 0.72, 0, 0, 0);
    b.sph(C.lamp, lx, 3.58, lz, 0.44, 0.4, 0.44);
    circle(lx, lz, 0.18);
  }

  // ===== pond =====
  const water = new THREE.Mesh(new THREE.CircleGeometry(4.2, 44), mat(C.water));
  water.rotation.x = -Math.PI / 2;
  water.position.set(21, 0.045, 22.5);
  water.receiveShadow = true;
  scene.add(water);
  const waterL = new THREE.Mesh(new THREE.CircleGeometry(3.2, 36), new THREE.MeshBasicMaterial({ color: C.waterL, transparent: true, opacity: 0.45, depthWrite: false }));
  waterL.rotation.x = -Math.PI / 2;
  waterL.position.set(21, 0.055, 22.5);
  scene.add(waterL);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.15;
    const r = 4.42;
    b.add('rock', i % 2 ? C.rock : C.rockD, 21 + Math.cos(a) * r, 0.16, 22.5 + Math.sin(a) * r, 0.9, 0.5, 0.82, 0, a * 1.7, 0);
  }
  // lily pads and a lotus
  b.cyl(C.greenL, 19.3, 0.075, 21.6, 0.8, 0.035, 0, 0.4, 0);
  b.cyl(C.greenL, 22.7, 0.075, 23.9, 0.66, 0.035, 0, 1.2, 0);
  b.cyl(C.greenL, 21.2, 0.075, 24.6, 0.56, 0.035, 0, 2.0, 0);
  b.cyl(C.pink, 22.75, 0.11, 23.95, 0.26, 0.09, 0, 0, 0, 'cyl6');
  // tall reeds on the far side
  for (let i = 0; i < 9; i++) {
    const a = 0.4 + i * 0.16;
    const x = 21 + Math.cos(a) * 4.9;
    const z = 22.5 + Math.sin(a) * 4.7;
    b.box(C.greenD, x, 0.45, z, 0.07, 0.9, 0.07);
    b.box(C.hair || '#6b4226', x, 0.98, z, 0.11, 0.3, 0.11);
  }
  // big flat rock on the far side of the pond (Right Arm sits here)
  b.add('rock', C.rock, 18.2, 0.3, 26.4, 1.75, 0.85, 1.55, 0, 0.6, 0);
  b.add('rock', C.rockD, 17.5, 0.16, 27.2, 0.8, 0.45, 0.7, 0, 1.4, 0);
  circle(18.2, 26.4, 0.72);

  // ===== picnic table in the north grove =====
  {
    const px = 16.5, pz = -20.2;
    b.box(C.wood, px, 0.74, pz, 2.4, 0.1, 1.0);
    b.box(C.woodLight, px, 0.795, pz, 2.44, 0.03, 1.04);
    for (const sz of [-0.84, 0.84]) b.box(C.wood, px, 0.45, pz + sz, 2.4, 0.08, 0.34);
    for (const sx of [-0.95, 0.95]) {
      b.box(C.woodDark, px + sx, 0.37, pz - 0.3, 0.1, 0.74, 0.1);
      b.box(C.woodDark, px + sx, 0.37, pz + 0.3, 0.1, 0.74, 0.1);
      b.box(C.woodDark, px + sx, 0.25, pz - 0.84, 0.1, 0.46, 0.1);
      b.box(C.woodDark, px + sx, 0.25, pz + 0.84, 0.1, 0.46, 0.1);
      b.box(C.woodDark, px + sx, 0.62, pz, 0.1, 0.12, 1.8);
    }
    boxCol(px - 1.25, px + 1.25, pz - 1.05, pz + 1.05);
    // a plate and some fruit for a picnic feel
    b.cyl(C.white, px - 0.55, 0.815, pz, 0.42, 0.025);
    b.sph(C.red, px - 0.55, 0.9, pz, 0.2);
    b.sph(C.yellow, px - 0.2, 0.86, pz + 0.25, 0.17);
  }

  b.build();

  // ===== surfaces / ground query =====
  function groundHeight(x, z, limit) {
    let h = 0;
    for (const s of surfaces) {
      if (x >= s.x1 && x <= s.x2 && z >= s.z1 && z <= s.z2) {
        const v = s.y1 + ((s.y2 - s.y1) * (x - s.x1)) / (s.x2 - s.x1);
        if (v <= limit && v > h) h = v;
      }
    }
    return h;
  }

  // ===== pickups =====
  const pickups = {};
  const pickupList = [];
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffe066' });
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#fff2a8' });
  PART_DEFS.forEach((def, i) => {
    const grp = new THREE.Group();
    grp.position.set(def.x, def.y, def.z);
    const vis = makePickupVisual(def.key);
    vis.scale.setScalar(1.25);
    grp.add(vis);
    scene.add(grp);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 30), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(def.x, def.groundY + 0.06, def.z);
    scene.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe066', transparent: true, opacity: 0.26, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 7, 10, 1, true), beamMat);
    beamMesh.position.set(def.x, def.groundY + 3.5, def.z);
    scene.add(beamMesh);

    const sparkles = new THREE.Group();
    sparkles.position.set(def.x, def.y, def.z);
    for (let k = 0; k < 5; k++) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(k === 0 ? 0.1 : 0.065, 0), sparkMat);
      const a = (k / 5) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.66, Math.sin(k * 2.1) * 0.32, Math.sin(a) * 0.66);
      sparkles.add(sp);
    }
    scene.add(sparkles);

    const p = { def, grp, vis, ring, beamMesh, beamMat, sparkles, taken: false, phase: i * 1.37 };
    pickups[def.key] = p;
    pickupList.push(p);
  });

  function update(dt, t) {
    for (const sw of swings) sw.g.rotation.z = Math.sin(t * 1.7 + sw.phase) * 0.2;
    for (const p of pickupList) {
      if (p.taken) continue;
      p.grp.position.y = p.def.y + Math.sin(t * 2.2 + p.phase) * 0.1;
      p.grp.rotation.y = t * 1.3 + p.phase;
      p.sparkles.rotation.y = -t * 2.1 + p.phase;
      p.sparkles.position.y = p.grp.position.y;
      const s = 1 + Math.sin(t * 4 + p.phase) * 0.08;
      p.ring.scale.set(s, s, s);
      p.beamMat.opacity = 0.2 + Math.sin(t * 3 + p.phase) * 0.07;
    }
    waterL.scale.setScalar(1 + Math.sin(t * 1.1) * 0.03);
    waterL.rotation.z = t * 0.05;
  }

  function setPickupVisible(key, visible) {
    const p = pickups[key];
    if (!p) return;
    p.taken = !visible;
    p.grp.visible = visible;
    p.ring.visible = visible;
    p.beamMesh.visible = visible;
    p.sparkles.visible = visible;
  }

  return { circles, boxes, surfaces, groundHeight, pickups, update, setPickupVisible };
}
