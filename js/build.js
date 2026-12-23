// Shared building blocks: colours, cached materials, a primitive batcher and signs.
import * as THREE from 'three';

export const C = {
  grass: '#7fc65e', grass2: '#74b955', grassH: '#8bd068', grassS: '#98da72', path: '#e6cf9f',
  sand: '#f1d690', sandDark: '#d9b56b',
  wood: '#bd7f49', woodDark: '#8a5a2f', woodLight: '#d9a25f', woodPale: '#ecd3a3',
  red: '#e63946', yellow: '#ffc93c', blue: '#2a7de1', sky: '#4fb3e8', teal: '#22b8a6',
  orange: '#ff8c42', pink: '#ff6fa5', purple: '#9b6be0', white: '#ffffff',
  green: '#3f9c4a', greenD: '#2e7d45', greenL: '#63b85a', greenXL: '#86cf6a',
  metal: '#c7cfd6', metalD: '#8f9aa5', dark: '#4a4f57',
  water: '#4fb3e8', waterL: '#83d3f6', rock: '#a3abb4', rockD: '#828c96',
  lamp: '#fff3c4',
  dirt: '#b98a56', dirtDark: '#96693f', dirtLight: '#cfa26c',
  fairway: '#8fd66b', green: '#a6e37f', fringe: '#78c356', bunker: '#f0dda0',
  caveRock: '#5d4c3f', caveRockL: '#7b6653', caveFloor: '#7d6650', caveDark: '#140e0b', caveDome: '#493b31',
  glow: '#ffb45e',
};

export const G = {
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
export function mat(color, opts) {
  const key = opts ? color + '|' + JSON.stringify(opts) : color;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
    matCache.set(key, m);
  }
  return m;
}
export function basicMat(color) {
  const key = 'basic|' + color;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color });
    m.userData.shared = true;
    matCache.set(key, m);
  }
  return m;
}

// Collects thousands of small primitives into a handful of InstancedMeshes.
export class Builder {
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

export function beam(scene, color, x1, y1, z1, x2, y2, z2, r = 0.06) {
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
function finishTexture(cv) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeSignTexture(lines) {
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
  return finishTexture(cv);
}

// Wide wooden board, used over gates and arches.
export function makeBannerTexture(lines) {
  const w = 1024;
  const h = 200;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#fdf3d7';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8a5a2f';
  g.lineWidth = 14;
  g.strokeRect(7, 7, w - 14, h - 14);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = n === 1 ? 112 : i === 0 ? 92 : 54;
    g.font = `${i === 0 ? 900 : 800} ${size}px "Trebuchet MS", Verdana, Arial, sans-serif`;
    g.fillStyle = i === 0 ? '#c1121f' : '#7a3f14';
    g.fillText(ln, w / 2, (h * (i + 0.5)) / n + 4);
  });
  return finishTexture(cv);
}

// Two-post wooden notice sign. `col` lets the caller register the posts as colliders.
export function buildSign(scene, x, z, rotY, lines, col, y0 = 0) {
  const g = new THREE.Group();
  g.position.set(x, y0, z);
  g.rotation.y = rotY;
  scene.add(g);
  for (const px of [-0.95, 0.95]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12), mat(C.woodDark));
    post.position.set(px, 1.15, 0);
    post.castShadow = true;
    g.add(post);
    if (col) {
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      col.colCyl(x + px * c, z - px * s, 0.15, y0, y0 + 2.3, 'wood');
    }
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.08), mat(C.wood));
  board.position.set(0, 1.95, 0);
  board.castShadow = true;
  g.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.52, 1.22), new THREE.MeshBasicMaterial({ map: makeSignTexture(lines) }));
  face.position.set(0, 1.95, 0.045);
  g.add(face);
  return g;
}

// A hanging plank sign with text (single narrow board).
export function hangingBoard(scene, text, x, y, z, rotY, width, height, color = C.woodDark) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  scene.add(g);
  const board = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.08), mat(color));
  board.castShadow = true;
  g.add(board);
  const tex = makeBannerTexture([text]);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.08, height - 0.06), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.z = 0.045;
  g.add(face);
  return g;
}
