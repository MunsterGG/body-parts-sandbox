// The Mole Cavern under the golf green: rock room, diggers, carriers, wanderers,
// the foreman mole with the yellow "!" and four closed passages that lead off.
import * as THREE from 'three';
import { C, mat, buildSign } from './build.js';
import { makeMole } from './actors.js';

export const CAVERN = { x: 86, z: 10, floorY: -14, radius: 15.2, spawnX: 86, spawnZ: 10, foremanX: 86, foremanZ: 5.0 };

export function buildCavern(scene, b, ctx) {
  const { colBox, colCyl, surf } = ctx;
  const X = CAVERN.x;
  const Z = CAVERN.z;
  const F = CAVERN.floorY;
  const R = CAVERN.radius;

  // ---------------- floor, dome and walls ----------------
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.8, 44), mat(C.caveFloor));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(X, F + 0.012, Z);
  floor.receiveShadow = true;
  scene.add(floor);

  // a lighter worn patch in the middle and dirt paths to the passages
  for (const [px, pz, r] of [[X, Z, 4.2], [X, Z + 9, 2.2], [X - 8, Z - 3, 2.0], [X + 8, Z + 2, 2.0]]) {
    b.cyl('#8c7459', px, F + 0.02, pz, r * 2, 0.03, 0, 0, 0);
  }

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(16.8, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: C.caveDome, side: THREE.BackSide }),
  );
  dome.scale.y = 0.42;
  dome.position.set(X, F + 7.0, Z);
  scene.add(dome);

  // stalactites hanging from the dome
  for (const [dx, dz, h, r] of [[-6, 4, 2.6, 0.55], [5, -5, 3.0, 0.6], [7, 5, 1.8, 0.4], [-4, -7, 2.2, 0.45], [0, 8, 2.4, 0.5], [-9, -2, 1.6, 0.4]]) {
    const edge = Math.hypot(dx, dz) / 16.8;
    const domeY = F + 7.0 + 16.8 * 0.42 * Math.sqrt(Math.max(0, 1 - edge * edge));
    b.add('cone', C.caveRock, X + dx, domeY - h / 2 + 0.25, Z + dz, r * 2, h, r * 2, Math.PI, dx, 0);
  }

  // ring of rock chunks for the walls
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2;
    for (let lvl = 0; lvl < 3; lvl++) {
      const r = R + 1.3 + lvl * 0.45;
      const size = 3.3 - lvl * 0.5;
      b.add('rock', (i + lvl) % 2 ? C.caveRock : C.caveRockL, X + Math.cos(a) * r, F + 1.0 + lvl * 2.35, Z + Math.sin(a) * r,
        size * 1.3, size * 1.55, size * 1.3, i * 0.7, a + lvl, i * 0.3);
    }
  }

  // the shaft the head drops down (from the hole above)
  {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 7.2, 16, 1, true), new THREE.MeshLambertMaterial({ color: '#1c1612', side: THREE.BackSide }));
    shaft.position.set(X, F + 7.6, Z);
    scene.add(shaft);
  }

  // ---------------- closed passages ----------------
  const passages = [
    { name: 'EAST', dx: 1, dz: 0, sign: ['TO THE MINES', 'Dig site 3 · closed for now'] },
    { name: 'NORTH', dx: 0, dz: -1, sign: ['DEEPER TUNNELS', 'Bats only · coming soon'] },
    { name: 'WEST', dx: -1, dz: 0, sign: ['MUSHROOM GROTTO', 'Glow-worms at work'] },
    { name: 'SOUTH', dx: 0, dz: 1, sign: ['MOLE MARKET', 'Opening later'] },
  ];
  const passageInfo = [];
  for (const p of passages) {
    const px = X + p.dx * (R - 1.35);
    const pz = Z + p.dz * (R - 1.35);
    const ry = Math.atan2(p.dx, p.dz); // local +z points out of the cavern
    const g = new THREE.Group();
    g.position.set(px, F, pz);
    g.rotation.y = ry;
    scene.add(g);

    // dark doorway at the back of a short tunnel mouth
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.0), new THREE.MeshBasicMaterial({ color: '#0b0806' }));
    dark.position.set(0, 1.5, 0.5);
    dark.rotation.y = Math.PI;
    g.add(dark);
    // tunnel mouth frame: two pillars and a lintel, rock coloured
    for (const sx of [-1.55, 1.55]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.4, 1.4), mat(C.caveRockL));
      pil.position.set(sx, 1.7, 0.0);
      pil.castShadow = true;
      g.add(pil);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.7, 1.5), mat(C.caveRock));
    lintel.position.set(0, 3.5, 0.0);
    lintel.castShadow = true;
    g.add(lintel);
    // boulders around the mouth
    b.add('rock', C.caveRockL, px + Math.cos(ry) * 1.9 + 0.4, F + 0.5, pz - Math.sin(ry) * 1.9, 1.4, 1.1, 1.3, 0.3, ry, 0.2);
    b.add('rock', C.caveRock, px - Math.cos(ry) * 1.9 - 0.4, F + 0.45, pz + Math.sin(ry) * 1.9, 1.2, 1.0, 1.2, 0.1, ry + 1, 0);

    // solid closed gate across the opening
    const half = 1.9;
    const gx1 = Math.min(px - Math.abs(p.dx) * 0.6 - Math.abs(p.dz) * half, px + Math.abs(p.dx) * 0.6 + Math.abs(p.dz) * half);
    const gx2 = Math.max(px - Math.abs(p.dx) * 0.6 - Math.abs(p.dz) * half, px + Math.abs(p.dx) * 0.6 + Math.abs(p.dz) * half);
    const gz1 = Math.min(pz - Math.abs(p.dz) * 0.6 - Math.abs(p.dx) * half, pz + Math.abs(p.dz) * 0.6 + Math.abs(p.dx) * half);
    const gz2 = Math.max(pz - Math.abs(p.dz) * 0.6 - Math.abs(p.dx) * half, pz + Math.abs(p.dz) * 0.6 + Math.abs(p.dx) * half);
    colBox(gx1, gx2, gz1, gz2, F, F + 4.2, 'wood');

    // sign beside the passage, facing back into the cavern
    const sx = px - p.dx * 0.2 - p.dz * 2.55;
    const sz = pz - p.dz * 0.2 + p.dx * 2.55;
    const signYaw = Math.atan2(-p.dx, -p.dz) + Math.atan2(-p.dz, -p.dx) * 0;
    buildSign(scene, sx, sz, Math.atan2(-p.dx, -p.dz), p.sign, ctx, F);
    void signYaw;
    passageInfo.push({ name: p.name, x: px, z: pz });
  }

  // ---------------- lights, lanterns and glowing mushrooms ----------------
  const lightDefs = [[X, F + 3.1, Z + 6.5, 26], [X - 7.5, F + 3.0, Z - 3.0, 22], [X + 7.5, F + 3.0, Z + 3.5, 22], [X, F + 3.2, Z - 8.0, 20]];
  const lanternPos = [];
  const lights = [];
  for (const [lx, ly, lz, intensity] of lightDefs) {
    // Kept out of the scene until the head is underground, so the park and golf
    // course do not pay for these lights.
    const pl = new THREE.PointLight('#ffb86b', intensity, 26, 1.5);
    pl.position.set(lx, ly, lz);
    lights.push(pl);
    lanternPos.push([lx, ly, lz]);
  }
  // lantern posts (glowing box + cap) under each light
  for (const [lx, ly, lz] of lanternPos) {
    const postX = lx + 0.9;
    const postZ = lz - 0.4;
    b.cyl(C.woodDark, postX, F + (ly - F) / 2, postZ, 0.14, ly - F - 0.2);
    b.box(C.dark, postX, ly + 0.2, postZ, 0.34, 0.06, 0.34);
    b.box('#ffd27a', postX, ly, postZ, 0.24, 0.34, 0.24);
    b.box(C.dark, postX, ly - 0.2, postZ, 0.32, 0.05, 0.32);
    colCyl(postX, postZ, 0.12, F, ly, 'wood');
  }
  // glowing mushrooms near the walls
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399 + 0.4;
    const r = 11.6 + (i % 3) * 1.1;
    const mx = X + Math.cos(a) * r;
    const mz = Z + Math.sin(a) * r;
    const s = 0.7 + (i % 3) * 0.22;
    b.cyl('#d9d2c4', mx, F + 0.16 * s, mz, 0.12 * s, 0.32 * s);
    b.sph(i % 2 ? '#63ecda' : C.glow, mx, F + 0.36 * s, mz, 0.36 * s, 0.2 * s, 0.36 * s);
  }

  // ---------------- props: crates, barrels, sand piles, rails ----------------
  const crate = (x, z, s = 0.62, y = F, rot = 0.3) => {
    b.box(C.wood, x, y + s / 2, z, s, s, s, rot);
    b.box(C.woodDark, x, y + s / 2, z, s + 0.04, 0.08, s + 0.04, rot);
    colBox(x - 0.36, x + 0.36, z - 0.36, z + 0.36, y, y + s, 'wood');
    surf(x - 0.36, x + 0.36, z - 0.36, z + 0.36, y + s, y + s, 'wood');
  };
  crate(80.6, 14.6, 0.62, F, 0.2);
  crate(79.8, 15.2, 0.62, F, -0.4);
  crate(80.2, 14.9, 0.54, F + 0.62, 0.6);
  crate(93.4, 7.2, 0.62, F, 0.1);
  b.cyl(C.metalD, 92.6, F + 0.36, 7.9, 0.64, 0.72);
  b.cyl(C.metal, 92.6, F + 0.66, 7.9, 0.68, 0.06);
  colCyl(92.6, 7.9, 0.36, F, F + 0.72, 'metal');

  // dirt piles where the diggers work
  for (const [px, pz] of [[76.6, 5.6], [95.2, 15.2]]) {
    b.add('cone', '#8a6a4b', px, F + 0.42, pz, 2.0, 0.85, 2.0, 0, 0.4, 0);
    b.add('cone', '#a17d58', px + 0.5, F + 0.22, pz + 0.4, 1.2, 0.45, 1.2, 0, 1.2, 0);
    surf(px - 0.9, px + 0.9, pz - 0.9, pz + 0.9, F + 0.45, F + 0.45, 'sand');
  }

  // short length of mine-cart rail
  for (const ox of [0, 1.1, 2.2, 3.3]) b.box(C.metalD, X - 8.6 + ox, F + 0.05, Z + 4.4, 0.12, 0.08, 1.5);
  for (const oz of [3.8, 5.0]) b.box(C.dark, X - 6.9, F + 0.08, Z + oz, 4.2, 0.06, 0.09);

  // ---------------- moles ----------------
  const moleDefs = [
    { kind: 'foreman', x: CAVERN.foremanX, z: CAVERN.foremanZ, fur: '#7c5d3f' },
    { kind: 'digger', x: 77.6, z: 6.4, fur: '#6b6460' },
    { kind: 'digger', x: 94.3, z: 14.9, fur: '#6f665c' },
    { kind: 'carrier', x: 81.4, z: 12.6, fur: '#7a5b45', cargo: 'crate', path: [[81.4, 12.6], [89.8, 14.6]] },
    { kind: 'carrier', x: 92.0, z: 6.4, fur: '#6d5646', cargo: 'lantern', path: [[92.0, 6.4], [89.2, 14.2]] },
    { kind: 'wander', x: 83.0, z: 16.4, fur: '#5f5148', hat: false },
    { kind: 'wander', x: 90.2, z: 17.6, fur: '#695a4c' },
    { kind: 'wander', x: 79.4, z: 10.6, fur: '#5b4d44', hat: false },
  ];
  const moles = moleDefs.map((def, i) => {
    const m = makeMole(def.kind, { fur: def.fur, cargo: def.cargo, hat: def.hat });
    m.group.position.set(def.x, F, def.z);
    scene.add(m.group);
    const col = colCyl(def.x, def.z, def.kind === 'foreman' ? 0.4 : 0.36, F, F + (def.kind === 'foreman' ? 1.15 : 1.0), 'ground');
    return {
      def, m, col, idx: i,
      x: def.x, z: def.z, yaw: 0,
      path: def.path || null, seg: 0, dir: 1, wait: 0,
      target: null, speed: def.kind === 'carrier' ? 0.95 : 0.7,
      phase: i * 1.37,
    };
  });

  // ---------------- per-frame animation ----------------
  const tmp = new THREE.Vector3();
  function update(dt, t, info = {}) {
    const pp = info.player || { x: 0, y: 0, z: -100 };
    const cam = info.camera;
    for (const mo of moles) {
      const { m, def } = mo;
      let moving = false;
      let faceYaw = mo.yaw;
      if (def.kind === 'foreman') {
        // Always waves the head over; turns to face the player when close.
        const dx = pp.x - mo.x;
        const dz = pp.z - mo.z;
        const dist = Math.hypot(dx, dz);
        mo.yaw = dist < 13 ? Math.atan2(dx, dz) : 0;
        m.group.rotation.y = mo.yaw;
        m.group.position.y = F + Math.abs(Math.sin(t * 3.2)) * 0.04;
        m.pawR.rotation.z = -2.35 + Math.sin(t * 8.5) * 0.42;
        m.pawR.rotation.x = -0.25;
        m.pawL.rotation.z = 0.3 + Math.sin(t * 3.2) * 0.08;
        m.head.rotation.z = Math.sin(t * 4) * 0.08;
        m.group.scale.setScalar(1);
        if (m.mark) {
          m.mark.position.y = 1.44 + Math.sin(t * 3.4) * 0.08;
          m.mark.rotation.y = t * 1.6;
        }
      } else if (def.kind === 'digger') {
        const dig = Math.sin(t * 8.5 + mo.phase);
        m.group.rotation.x = 0.22 + dig * 0.07;
        m.group.rotation.y = mo.idx === 1 ? 0.5 : 3.4;
        m.pawR.rotation.x = -1.35 + dig * 0.75;
        m.pawL.rotation.x = -0.9 - dig * 0.55;
        m.pawR.rotation.z = -0.25;
        m.pawL.rotation.z = 0.25;
        m.head.rotation.x = 0.25 + dig * 0.08;
        m.group.position.set(mo.x, F, mo.z);
      } else if (def.kind === 'carrier') {
        const [a, bpt] = mo.path;
        const dx = bpt[0] - a[0];
        const dz = bpt[1] - a[1];
        const L = Math.hypot(dx, dz);
        const period = L / mo.speed;
        // Ping-pong along the path with a short pause at each end.
        const tt = (t + mo.phase * 3) % (period * 2 + 2.4);
        let u;
        let dir = 1;
        if (tt < 1.2) { u = 0; dir = 1; mo.wait = 1.2 - tt; }
        else if (tt < 1.2 + period) { u = (tt - 1.2) / period; dir = 1; }
        else if (tt < 2.4 + period) { u = 1; dir = -1; mo.wait = 2.4 + period - tt; }
        else { u = 1 - (tt - 2.4 - period) / period; dir = -1; }
        const nx = a[0] + dx * u;
        const nz = a[1] + dz * u;
        const yaw = Math.atan2(dx * dir, dz * dir);
        mo.yaw = yaw;
        mo.x = nx;
        mo.z = nz;
        mo.col.x = nx;
        mo.col.z = nz;
        m.group.position.set(nx, F + Math.abs(Math.sin(t * 7 + mo.phase)) * 0.05, nz);
        m.group.rotation.y = yaw;
        moving = mo.wait <= 0;
        const step = moving ? Math.sin(t * 7 + mo.phase) : 0;
        m.group.rotation.z = step * 0.08;
        m.pawL.rotation.x = -0.9 + step * 0.25;
        m.pawR.rotation.x = -0.9 - step * 0.25;
        m.pawL.rotation.z = 0.45;
        m.pawR.rotation.z = -0.45;
        // lantern swings a little
        void faceYaw;
      } else {
        // wander: pick a random spot in the open floor, walk to it, pause, repeat.
        if (!mo.target || mo.wait > 0) {
          mo.wait -= dt;
          if (mo.wait <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const rr = 2.5 + Math.random() * 8.5;
            mo.target = [X + Math.cos(ang) * rr, Z + Math.sin(ang) * rr];
          }
        } else {
          const dx = mo.target[0] - mo.x;
          const dz = mo.target[1] - mo.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.15) {
            mo.target = null;
            mo.wait = 1.0 + Math.random() * 2.5;
          } else {
            const stepLen = Math.min(d, mo.speed * dt);
            mo.x += (dx / d) * stepLen;
            mo.z += (dz / d) * stepLen;
            // keep inside the open floor
            const cx = mo.x - X;
            const cz = mo.z - Z;
            const cd = Math.hypot(cx, cz);
            if (cd > R - 3.4) { mo.x = X + (cx / cd) * (R - 3.4); mo.z = Z + (cz / cd) * (R - 3.4); mo.target = null; }
            mo.yaw = Math.atan2(dx, dz);
            moving = true;
          }
        }
        mo.col.x = mo.x;
        mo.col.z = mo.z;
        const bob = moving ? Math.abs(Math.sin(t * 8 + mo.phase)) * 0.06 : Math.sin(t * 2 + mo.phase) * 0.015;
        m.group.position.set(mo.x, F + bob, mo.z);
        m.group.rotation.y = mo.yaw;
        const step = moving ? Math.sin(t * 8 + mo.phase) : 0;
        m.group.rotation.z = step * 0.07;
        m.pawL.rotation.x = -0.2 + step * 0.7;
        m.pawR.rotation.x = -0.2 - step * 0.7;
        m.pawL.rotation.z = 0.3;
        m.pawR.rotation.z = -0.3;
        m.head.rotation.y = moving ? 0 : Math.sin(t * 1.4 + mo.phase) * 0.4;
      }
    }
    void cam;
    void tmp;
  }

  return {
    center: { x: X, z: Z },
    floorY: F,
    radius: R,
    spawn: { x: CAVERN.spawnX, z: CAVERN.spawnZ },
    foreman: { x: CAVERN.foremanX, z: CAVERN.foremanZ },
    passages: passageInfo,
    moles,
    lights,
    update,
  };
}
