// Tumbleweed Park: playground with the playset, the park, and links to the route.
// Every solid thing registers a 3D collider so the head cannot pass through it.
import * as THREE from 'three';
import { C, mat, Builder, beam, makeBannerTexture, buildSign } from './build.js';
import { makeKid } from './actors.js';
import { buildRoute } from './route.js';
import { buildCavern, CAVERN } from './cavern.js';

export const PARK_HALF = 32;

export function buildWorld(scene) {
  const solids = [];
  const surfaces = [];
  const hills = [];
  const water = [];
  const swings = [];
  const b = new Builder(scene);

  const clamp = (v, a, b2) => Math.min(b2, Math.max(a, v));
  const colBox = (x1, x2, z1, z2, y0, y1, m = 'wood') => {
    const s = { t: 'box', x1, x2, z1, z2, y0, y1, m };
    solids.push(s);
    return s;
  };
  const colCyl = (x, z, r, y0, y1, m = 'wood') => {
    const s = { t: 'cyl', x, z, r, y0, y1, m };
    solids.push(s);
    return s;
  };
  const surf = (x1, x2, z1, z2, y1, y2 = y1, m = 'ground') => surfaces.push({ x1, x2, z1, z2, y1, y2, m });

  const ctx = { colBox, colCyl, surf, hills, water, addTree: null };

  // ===== ground and sky =====
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(210, 130), mat(C.grass));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(32, 0, -4);
  ground.receiveShadow = true;
  scene.add(ground);

  // Soft colour patches so the lawn is not one flat green
  const patchGeo = new THREE.CircleGeometry(1, 24);
  const patchMat = new THREE.MeshLambertMaterial({ color: C.grass2, transparent: true, opacity: 0.55, depthWrite: false });
  const patches = [
    [9, 19, 7, 4.5], [-12, 25, 8, 5], [24, -8, 6, 4], [-24, -18, 7, 5], [14, 27, 5, 3.5],
    [-26, 8, 6, 4], [4, -26, 7, 4], [-6, -18, 4, 3], [10, -8, 4.5, 3], [-16, -4, 4, 3],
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
    [58, 36, 2, 1.1], [74, 39, 22, 1.0], [92, 37, -6, 1.2], [46, 40, 26, 1.0],
  ];
  for (const [cx, cy, cz, s] of cloudDefs) {
    b.leaf(C.white, cx, cy, cz, 8 * s, 2.6 * s, 4.6 * s, 0.3);
    b.leaf(C.white, cx + 3.4 * s, cy - 0.3 * s, cz + 0.8 * s, 5.4 * s, 2.4 * s, 3.8 * s, 1.1);
    b.leaf(C.white, cx - 3.2 * s, cy - 0.4 * s, cz - 0.6 * s, 5 * s, 2.1 * s, 3.6 * s, 2.0);
  }

  // ===== park paths =====
  const path = (x, z, sx, sz) => b.box(C.path, x, 0.03, z, sx, 0.06, sz);
  path(0, 22, 2.3, 20);
  path(0, -22, 2.3, 20);
  path(23, 0, 18, 2.3);
  path(7.5, 17, 31, 2.2);
  path(0, -16, 44, 2.2);
  for (let i = 0; i < 4; i++) b.cyl(C.path, 0, 0.035, 10.9 - i * 1.15, 1.25, 0.05, 0, 0.37 * i);
  b.box(C.path, 0, 0.03, 13.4, 3.4, 0.06, 2.4);

  // ===== fences =====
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
    if (opt.solid === true) {
      if (Math.abs(dz) < 0.01) colBox(Math.min(x1, x2), Math.max(x1, x2), z1 - 0.11, z1 + 0.11, 0, h + 0.08, 'wood');
      else colBox(x1 - 0.11, x1 + 0.11, Math.min(z1, z2), Math.max(z1, z2), 0, h + 0.08, 'wood');
    }
  }

  // ===== playground fence =====
  const PG = { x1: -14, x2: 14, z1: -12, z2: 12 };
  const fenceOpt = {
    h: 1.06, postEvery: 1.9, railHeights: [0.38, 0.86],
    postColor: C.woodDark, railColor: C.woodLight, picketColor: C.wood, pickets: true,
  };
  const GATE = 1.8;
  // south side (z = 12) with gate
  fenceRun(PG.x1, PG.z2, -GATE, PG.z2, fenceOpt);
  fenceRun(GATE, PG.z2, PG.x2, PG.z2, fenceOpt);
  colBox(PG.x1 - 0.2, -GATE, PG.z2 - 0.14, PG.z2 + 0.16, 0, 1.15, 'wood');
  colBox(GATE, PG.x2 + 0.2, PG.z2 - 0.14, PG.z2 + 0.16, 0, 1.15, 'wood');
  // north side (z = -12) with gate
  fenceRun(PG.x1, PG.z1, -GATE, PG.z1, fenceOpt);
  fenceRun(GATE, PG.z1, PG.x2, PG.z1, fenceOpt);
  colBox(PG.x1 - 0.2, -GATE, PG.z1 - 0.16, PG.z1 + 0.14, 0, 1.15, 'wood');
  colBox(GATE, PG.x2 + 0.2, PG.z1 - 0.16, PG.z1 + 0.14, 0, 1.15, 'wood');
  // west side (x = -14)
  fenceRun(PG.x1, PG.z1, PG.x1, PG.z2, fenceOpt);
  colBox(PG.x1 - 0.16, PG.x1 + 0.14, PG.z1 - 0.15, PG.z2 + 0.15, 0, 1.15, 'wood');
  // east side (x = 14) with gate
  fenceRun(PG.x2, PG.z1, PG.x2, -GATE, fenceOpt);
  fenceRun(PG.x2, GATE, PG.x2, PG.z2, fenceOpt);
  colBox(PG.x2 - 0.14, PG.x2 + 0.16, PG.z1 - 0.15, -GATE, 0, 1.15, 'wood');
  colBox(PG.x2 - 0.14, PG.x2 + 0.16, GATE, PG.z2 + 0.15, 0, 1.15, 'wood');

  // playground arch sign over the south gate
  for (const sx of [-2.15, 2.15]) {
    b.box(C.woodDark, sx, 1.65, PG.z2, 0.2, 3.3, 0.2);
    colCyl(sx, PG.z2, 0.17, 0, 3.4, 'wood');
  }
  b.box(C.wood, 0, 3.38, PG.z2, 5.1, 0.72, 0.18);
  b.box(C.red, 0, 3.8, PG.z2, 5.4, 0.12, 0.3);
  {
    const archTex = makeBannerTexture(['PLAYGROUND']);
    for (const [zz, ry] of [[PG.z2 + 0.1, 0], [PG.z2 - 0.1, Math.PI]]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.64), new THREE.MeshBasicMaterial({ map: archTex }));
      face.position.set(0, 3.38, zz);
      face.rotation.y = ry;
      scene.add(face);
    }
  }

  // ===== park boundary fence (east side has the gap at z 7..13) =====
  const parkOpt = {
    h: 1.15, postEvery: 2.4, railHeights: [0.45, 0.95],
    postColor: C.woodDark, railColor: C.wood, pickets: false, solid: true,
  };
  const B = PARK_HALF;
  fenceRun(-B, -B, B, -B, parkOpt);
  fenceRun(-B, B, 7.0, B, parkOpt);
  fenceRun(13.0, B, B, B, parkOpt);
  fenceRun(-B, -B, -B, B, parkOpt);
  fenceRun(B, -B, B, 7.0, parkOpt);
  fenceRun(B, 13.0, B, B, parkOpt);
  // corner posts at the east gap are part of the gap fence in route.js

  // ===== playset (the start): tower, roof, ladder and long slide =====
  const TOP = 2.4;
  const T = { x1: -10.4, x2: -6.6, z1: -4.6, z2: -1.6 };
  const tcx = (T.x1 + T.x2) / 2;
  const tcz = (T.z1 + T.z2) / 2;
  ctx.playset = { x1: T.x1, x2: T.x2, z1: T.z1, z2: T.z2, top: TOP };
  {
    // Four tall posts
    for (const px of [T.x1, T.x2]) {
      for (const pz of [T.z1, T.z2]) {
        b.box(C.woodDark, px, 2.05, pz, 0.19, 4.1, 0.19);
        b.box(C.yellow, px, 1.35, pz, 0.22, 0.12, 0.22);
        colCyl(px, pz, 0.2, 0, 4.1, 'wood');
      }
    }
    // Platform slab
    b.box(C.wood, tcx, TOP - 0.09, tcz, T.x2 - T.x1 + 0.1, 0.18, T.z2 - T.z1 + 0.1);
    colBox(T.x1, T.x2, T.z1, T.z2, TOP - 0.2, TOP, 'wood');
    surf(T.x1, T.x2, T.z1, T.z2, TOP, TOP, 'wood');
    // Roof: yellow eave trim, red pyramid, finial and a little flag
    b.box(C.yellow, tcx, 4.06, tcz, 4.34, 0.12, 4.34);
    b.add('cone4', C.red, tcx, 4.5, tcz, 5.7, 0.86, 5.7, 0, Math.PI / 4, 0);
    b.add('cone4', C.orange, tcx, 4.42, tcz, 5.2, 0.4, 5.2, 0, Math.PI / 4, 0);
    b.sph(C.yellow, tcx, 4.98, tcz, 0.24);
    b.cyl(C.metalD, tcx, 5.28, tcz, 0.05, 0.6);
    b.box(C.yellow, tcx + 0.22, 5.46, tcz, 0.44, 0.26, 0.04);

    // Safety panels (plastic walls) on west, north and south
    b.box(C.teal, T.x1 + 0.08, 1.45, tcz, 0.08, 1.66, 2.86);
    b.box(C.red, tcx, 1.45, T.z1 + 0.08, 3.6, 1.66, 0.08);
    b.box(C.blue, tcx, 1.45, T.z2 - 0.08, 3.6, 1.66, 0.08);
    colBox(T.x1 - 0.02, T.x1 + 0.16, T.z1 - 0.1, T.z2 + 0.1, 0.3, 2.3, 'plastic');
    colBox(T.x1, T.x2, T.z1 - 0.02, T.z1 + 0.16, 0.3, 2.3, 'plastic');
    colBox(T.x1, T.x2, T.z2 - 0.16, T.z2 + 0.02, 0.3, 2.3, 'plastic');
    // Rounded windows on the north and south panels
    for (const px of [-9.4, -7.6]) {
      b.cyl(C.white, px, 1.5, T.z1 + 0.02, 0.5, 0.05, Math.PI / 2, 0, 0);
      b.cyl(C.white, px, 1.5, T.z2 - 0.02, 0.5, 0.05, Math.PI / 2, 0, 0);
    }
    // Ladder on the north side
    for (const px of [-9.0, -8.0]) {
      b.box(C.metal, px, 1.3, T.z1 - 0.1, 0.07, 2.6, 0.07);
      colCyl(px, T.z1 - 0.1, 0.07, 0, 2.6, 'metal');
    }
    for (let i = 0; i < 8; i++) b.cyl(C.metal, -8.5, 0.25 + i * 0.28, T.z1 - 0.1, 0.05, 0.9, 0, 0, Math.PI / 2);
  }

  // Long slide chute from the platform down to the east
  const SL = { x1: T.x2, x2: 2.4, y1: TOP, y2: 0.06, zc: -3.1, w: 1.12 };
  {
    const len = Math.hypot(SL.x2 - SL.x1, SL.y1 - SL.y2);
    const ang = Math.atan2(SL.y1 - SL.y2, SL.x2 - SL.x1);
    const slide = new THREE.Group();
    slide.position.set((SL.x1 + SL.x2) / 2, (SL.y1 + SL.y2) / 2, SL.zc);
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
    add(new THREE.BoxGeometry(len + 0.06, 0.09, SL.w), C.yellow, 0, -0.045, 0);
    for (const sz of [-1, 1]) {
      add(new THREE.BoxGeometry(len + 0.1, 0.3, 0.1), C.blue, 0, 0.1, sz * (SL.w / 2 + 0.05));
      add(new THREE.BoxGeometry(len + 0.1, 0.05, 0.14), C.sky, 0, 0.27, sz * (SL.w / 2 + 0.05));
    }
    for (let i = -3; i <= 3; i++) add(new THREE.BoxGeometry(0.14, 0.02, SL.w - 0.18), C.orange, i * 1.05, 0.008, 0, false);
    // physics: ramp surface plus stepped side walls
    surf(SL.x1, SL.x2, SL.zc - SL.w / 2, SL.zc + SL.w / 2, SL.y1, SL.y2, 'plastic');
    const N = 7;
    for (let i = 0; i < N; i++) {
      const xa = SL.x1 + ((SL.x2 - SL.x1) * i) / N;
      const xb = SL.x1 + ((SL.x2 - SL.x1) * (i + 1)) / N;
      const ya = SL.y1 + ((SL.y2 - SL.y1) * i) / N;
      const yb = SL.y1 + ((SL.y2 - SL.y1) * (i + 1)) / N;
      const ym = (ya + yb) / 2;
      for (const sz of [-1, 1]) {
        const zc = SL.zc + sz * (SL.w / 2 + 0.09);
        colBox(xa, xb, zc - 0.07, zc + 0.07, ym - 0.05, ym + 0.42, 'plastic');
      }
    }
    // flat run-out at the bottom
    b.box(C.yellow, (SL.x2 + 4.2) / 2, 0.03, SL.zc, 4.2 - SL.x2, 0.06, SL.w + 0.1);
    b.box(C.blue, (SL.x2 + 4.2) / 2, 0.075, SL.zc - SL.w / 2 - 0.04, 4.2 - SL.x2, 0.09, 0.09);
    b.box(C.blue, (SL.x2 + 4.2) / 2, 0.075, SL.zc + SL.w / 2 + 0.04, 4.2 - SL.x2, 0.09, 0.09);
    surf(SL.x2, 4.2, SL.zc - SL.w / 2, SL.zc + SL.w / 2, 0.06, 0.06, 'plastic');
  }

  // ===== swings =====
  {
    const sx1 = 5.0, sx2 = 10.0, sz = -4.5, beamY = 2.72;
    b.box(C.wood, (sx1 + sx2) / 2, beamY, sz, sx2 - sx1 + 0.7, 0.2, 0.16);
    colBox(sx1 - 0.35, sx2 + 0.35, sz - 0.1, sz + 0.1, beamY - 0.12, beamY + 0.12, 'wood');
    for (const ax of [sx1, sx2]) {
      for (const lz of [-0.85, 0.85]) {
        beam(scene, C.woodDark, ax, beamY - 0.06, sz, ax, 0, sz + lz, 0.085);
        colCyl(ax, sz + lz, 0.16, 0, beamY, 'wood');
      }
      b.box(C.metalD, ax, 0.55, sz, 0.1, 0.1, 0.62);
    }
    const seatCols = [C.red, C.blue];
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
      // seat collider (static, plastic seat)
      colBox(x - 0.34, x + 0.34, sz - 0.16, sz + 0.16, 0.62, 0.82, 'plastic');
    });
  }

  // ===== climbing arch (metal) =====
  {
    const cx = 8.5, zs = [3.2, 4.2, 5.2], cols = [C.red, C.yellow, C.blue], R = 1.6;
    zs.forEach((z, i) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(R, 0.08, 8, 30, Math.PI), mat(cols[i]));
      arch.position.set(cx, 0, z);
      arch.castShadow = true;
      scene.add(arch);
      colCyl(cx - R, z, 0.14, 0, 2.4, 'metal');
      colCyl(cx + R, z, 0.14, 0, 2.4, 'metal');
      // the curved top as a stepped bar
      colBox(cx - 0.35, cx + 0.35, z - 0.1, z + 0.1, R - 0.12, R + 0.22, 'metal');
    });
    beam(scene, C.metal, cx, R + 0.06, zs[0] - 0.05, cx, R + 0.06, zs[2] + 0.05, 0.055);
    colBox(cx - 0.09, cx + 0.09, zs[0] - 0.1, zs[2] + 0.1, R - 0.02, R + 0.14, 'metal');
    const hx = R * Math.cos(Math.PI / 6);
    for (const sx of [-1, 1]) {
      beam(scene, C.teal, cx + sx * hx, R * 0.5, zs[0], cx + sx * hx, R * 0.5, zs[2], 0.05);
      colCyl(cx + sx * hx, (zs[0] + zs[2]) / 2, 0.09, R * 0.5 - 0.1, R * 0.5 + 0.1, 'metal');
    }
    for (let i = 0; i < 3; i++) {
      b.box(C.white, cx, R + 0.32 + i * 0.02, zs[i], 0.04, 0.34, 0.04);
      b.box(cols[i], cx + 0.17, R + 0.42, zs[i], 0.3, 0.18, 0.03);
    }
  }

  // ===== spring rider (little duck, plastic) =====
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
    colCyl(x, z, 0.4, 0, 1.05, 'plastic');
  }

  // ===== sandbox =====
  {
    const cx = -4.5, cz = 5.2, half = 2.3;
    b.box(C.sand, cx, 0.07, cz, half * 2 - 0.36, 0.14, half * 2 - 0.36);
    b.box(C.wood, cx, 0.11, cz - half + 0.11, half * 2, 0.22, 0.22);
    b.box(C.wood, cx, 0.11, cz + half - 0.11, half * 2, 0.22, 0.22);
    b.box(C.wood, cx - half + 0.11, 0.11, cz, 0.22, 0.22, half * 2 - 0.44);
    b.box(C.wood, cx + half - 0.11, 0.11, cz, 0.22, 0.22, half * 2 - 0.44);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box(C.woodLight, cx + sx * (half - 0.1), 0.3, cz + sz * (half - 0.1), 0.42, 0.07, 0.42, Math.PI / 4);
    }
    // low frame and sand as walkable surfaces
    surf(cx - half + 0.2, cx + half - 0.2, cz - half + 0.2, cz + half - 0.2, 0.14, 0.14, 'sand');
    surf(cx - half, cx + half, cz - half, cz - half + 0.22, 0.22, 0.22, 'wood');
    surf(cx - half, cx + half, cz + half - 0.22, cz + half, 0.22, 0.22, 'wood');
    surf(cx - half, cx - half + 0.22, cz - half + 0.22, cz + half - 0.22, 0.22, 0.22, 'wood');
    surf(cx + half - 0.22, cx + half, cz - half + 0.22, cz + half - 0.22, 0.22, 0.22, 'wood');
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
    colCyl(tx, tz, 0.36, 0, 0.85, 'sand');
    // bucket (metal)
    b.cyl(C.red, cx + 1.35, 0.27, cz + 1.3, 0.36, 0.28);
    b.cyl(C.blue, cx + 1.35, 0.42, cz + 1.3, 0.3, 0.04);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 14, Math.PI), mat(C.metalD));
    handle.position.set(cx + 1.35, 0.42, cz + 1.3);
    scene.add(handle);
    colCyl(cx + 1.35, cz + 1.3, 0.2, 0, 0.42, 'metal');
  }

  // ===== benches (wood) =====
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
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const hx = 0.95 * c + 0.14 * s + 0.03;
    const hz = 0.95 * s + 0.14 * c + 0.03;
    colBox(x - hx, x + hx, z - hz, z + hz, 0.05, 1.1, 'wood');
  }
  addBench(1.8, 9.0, 0);
  addBench(-10.8, 7.5, Math.PI / 2);
  addBench(16.8, 18.7, 0.835);
  addBench(-22.5, 16.0, Math.PI / 2);

  // ===== signs =====
  buildSign(scene, 2.95, 11.1, 0, ['Tumbleweed Park', 'Dirt road → over the hill', 'Golf course → duck the fence'], ctx);
  buildSign(scene, -2.9, 14.9, 0, ['Tumbleweed Park', 'Pond →   Grove ↑', 'Big Oak Tree ↙'], ctx);

  // ===== trees =====
  function addTree(x, z, s, big) {
    b.cyl(C.woodDark, x, 1.2 * s, z, 0.62 * s, 2.4 * s);
    b.cyl(C.wood, x, 1.25 * s, z, 0.46 * s, 2.4 * s);
    const cols = [C.green, C.greenD, C.greenL];
    const blobs = big
      ? [[0, 3.5, 0, 3.6], [-1.5, 2.9, 0.5, 2.5], [1.4, 3.0, -0.4, 2.6], [0.2, 4.8, 0.3, 2.4], [-0.5, 3.1, -1.4, 2.3], [0.6, 3.0, 1.4, 2.3], [0.9, 4.1, -1.0, 2.0]]
      : [[0, 3.3, 0, 2.5], [-0.85, 2.75, 0.35, 1.8], [0.8, 2.8, -0.3, 1.85], [0.1, 4.15, 0.15, 1.6]];
    blobs.forEach((bl, i) => b.leaf(cols[i % 3], x + bl[0] * s, bl[1] * s, z + bl[2] * s, bl[4 - 1] * s, bl[3] * s * 0.86, bl[3] * s, i * 1.3));
    colCyl(x, z, (big ? 0.56 : 0.36) * s + 0.08, 0, 2.4 * s, 'wood');
  }
  ctx.addTree = addTree;
  const trees = [
    [-18.2, -7, 1.0], [-18.8, 3, 1.1], [-17.6, 10.2, 0.95], [17.8, -9, 1.0], [18.2, 9.6, 1.05],
    [7.2, -20.6, 1.0], [-24, 9, 1.1], [-25.5, -9, 1.0], [-12, 22.6, 0.95], [8, 22, 1.05],
    [12, 27, 1.0], [-8, -25, 1.05], [9, -25.5, 1.0], [25.5, -12, 1.1], [26.5, -25, 1.0],
    [27.5, 2.2, 1.0], [-26, 26.5, 1.05], [-27.5, -22.5, 1.0], [26.5, 29, 0.95], [29.5, 16.5, 0.9],
    [13.5, -29, 1.0], [-14, -29.5, 1.0], [-29.5, 14.5, 0.95], [4.6, 28.8, 0.9], [-4.4, -28.6, 0.9],
    [-29, -3, 0.95], [29, -17.5, 0.95], [17.2, 1.6, 0.9],
  ];
  for (const [x, z, s] of trees) addTree(x, z, s, false);
  addTree(-19, 20.8, 1.65, true);

  // far tree line outside the park (backdrop only, no colliders)
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + 0.13;
    const r = 43 + (i % 3) * 4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (x > 20 && z > -2 && z < 22) continue; // keep the east route clear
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

  // ===== lamps (metal) =====
  const lamps = [
    [2.0, 14.2], [-1.9, 22.6], [2.0, 28.4], [-1.9, -14.4], [1.9, -22.6], [-1.9, -28.6],
    [15.4, 1.9], [22, -1.9], [29.4, -1.6],
  ];
  for (const [lx, lz] of lamps) {
    b.cyl(C.dark, lx, 0.16, lz, 0.36, 0.32);
    b.cyl(C.dark, lx, 1.75, lz, 0.16, 3.3);
    b.cyl(C.dark, lx, 3.44, lz, 0.5, 0.08);
    b.add('cone', C.dark, lx, 3.84, lz, 0.72, 0.34, 0.72, 0, 0, 0);
    b.sph(C.lamp, lx, 3.58, lz, 0.44, 0.4, 0.44);
    colCyl(lx, lz, 0.18, 0, 3.3, 'metal');
  }

  // ===== pond =====
  const pondWater = new THREE.Mesh(new THREE.CircleGeometry(4.2, 44), mat(C.water));
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.set(21, 0.045, 22.5);
  pondWater.receiveShadow = true;
  scene.add(pondWater);
  const waterL = new THREE.Mesh(new THREE.CircleGeometry(3.2, 36), new THREE.MeshBasicMaterial({ color: C.waterL, transparent: true, opacity: 0.45, depthWrite: false }));
  waterL.rotation.x = -Math.PI / 2;
  waterL.position.set(21, 0.055, 22.5);
  scene.add(waterL);
  ctx.water.push({ x1: 17.0, x2: 25.0, z1: 18.5, z2: 26.5, y: 0.12, name: 'pond', round: { x: 21, z: 22.5, r: 4.2 } });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.15;
    const r = 4.42;
    b.add('rock', i % 2 ? C.rock : C.rockD, 21 + Math.cos(a) * r, 0.16, 22.5 + Math.sin(a) * r, 0.9, 0.5, 0.82, 0, a * 1.7, 0);
  }
  b.cyl(C.greenL, 19.3, 0.075, 21.6, 0.8, 0.035, 0, 0.4, 0);
  b.cyl(C.greenL, 22.7, 0.075, 23.9, 0.66, 0.035, 0, 1.2, 0);
  b.cyl(C.greenL, 21.2, 0.075, 24.6, 0.56, 0.035, 0, 2.0, 0);
  b.cyl(C.pink, 22.75, 0.11, 23.95, 0.26, 0.09, 0, 0, 0, 'cyl6');
  for (let i = 0; i < 9; i++) {
    const a = 0.4 + i * 0.16;
    const x = 21 + Math.cos(a) * 4.9;
    const z = 22.5 + Math.sin(a) * 4.7;
    b.box(C.greenD, x, 0.45, z, 0.07, 0.9, 0.07);
    b.box('#6b4226', x, 0.98, z, 0.11, 0.3, 0.11);
  }
  // big flat rock on the far side of the pond (rock bonk)
  b.add('rock', C.rock, 18.2, 0.3, 26.4, 1.75, 0.85, 1.55, 0, 0.6, 0);
  b.add('rock', C.rockD, 17.5, 0.16, 27.2, 0.8, 0.45, 0.7, 0, 1.4, 0);
  colCyl(18.2, 26.4, 0.74, 0, 0.62, 'rock');

  // ===== picnic table in the north grove (wood) =====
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
    colBox(px - 1.22, px + 1.22, pz - 0.52, pz + 0.52, 0.5, 0.82, 'wood');
    surf(px - 1.2, px + 1.2, pz - 0.5, pz + 0.5, 0.82, 0.82, 'wood');
    for (const sz of [-0.84, 0.84]) {
      colBox(px - 1.2, px + 1.2, pz + sz - 0.17, pz + sz + 0.17, 0.2, 0.5, 'wood');
      surf(px - 1.2, px + 1.2, pz + sz - 0.17, pz + sz + 0.17, 0.5, 0.5, 'wood');
    }
    b.cyl(C.white, px - 0.55, 0.815, pz, 0.42, 0.025);
    b.sph(C.red, px - 0.55, 0.9, pz, 0.2);
    b.sph(C.yellow, px - 0.2, 0.86, pz + 0.25, 0.17);
  }

  // ===== the fat kid on top of the playset =====
  const kid = makeKid();
  const KID_POS = { x: -9.1, z: -3.1 };
  kid.group.position.set(KID_POS.x, TOP, KID_POS.z);
  kid.group.rotation.y = Math.PI / 2; // faces east, toward the head and the slide
  scene.add(kid.group);
  colCyl(KID_POS.x, KID_POS.z, 0.4, TOP, TOP + 1.4, 'ground');

  // ===== route east and the cavern =====
  const route = buildRoute(scene, b, ctx);
  const cavern = buildCavern(scene, b, ctx);

  b.build();

  // ===== ground query =====
  function hillHeight(x, z) {
    let best = 0;
    for (const h of hills) {
      const dx = x - h.x;
      const dz = z - h.z;
      const r2 = (dx * dx + dz * dz) / (h.R * h.R);
      if (r2 < 1) {
        const hh = h.H * (1 - r2) * (1 - r2);
        if (hh > best) best = hh;
      }
    }
    return best;
  }
  const inCavernXZ = (x, z) => {
    const dx = x - CAVERN.x;
    const dz = z - CAVERN.z;
    return dx * dx + dz * dz < CAVERN.radius * CAVERN.radius;
  };
  // Highest floor under (x, z) that is not above `limit` (the head's step height).
  function groundInfo(x, z, limit) {
    let h = -Infinity;
    let m = 'ground';
    if (0 <= limit) {
      h = 0;
      const hh = hillHeight(x, z);
      if (hh > 0 && hh <= limit) h = hh;
    }
    if (inCavernXZ(x, z) && CAVERN.floorY <= limit && CAVERN.floorY > h) {
      h = CAVERN.floorY;
      m = 'ground';
    }
    for (const s of surfaces) {
      if (x >= s.x1 && x <= s.x2 && z >= s.z1 && z <= s.z2) {
        const v = s.y1 + ((s.y2 - s.y1) * (x - s.x1)) / (s.x2 - s.x1);
        if (v <= limit + 1e-6 && v > h) {
          h = v;
          m = s.m;
        }
      }
    }
    if (h === -Infinity) h = 0;
    return { h, m };
  }
  const groundHeight = (x, z, limit) => groundInfo(x, z, limit).h;

  // Keep the head inside the playable edges (fences do the fine work).
  function confine(pos, inCavern) {
    if (inCavern) {
      const dx = pos.x - CAVERN.x;
      const dz = pos.z - CAVERN.z;
      const d = Math.hypot(dx, dz);
      const max = CAVERN.radius - 0.6;
      if (d > max) {
        pos.x = CAVERN.x + (dx / d) * max;
        pos.z = CAVERN.z + (dz / d) * max;
      }
      return;
    }
    pos.x = clamp(pos.x, -31.3, 100.3);
    pos.z = clamp(pos.z, -31.3, 31.3);
    if (pos.x > 31.6) {
      if (pos.x < 52.4) pos.z = clamp(pos.z, 5.05, 14.95);
      else pos.z = clamp(pos.z, -2.2, 24.2);
    }
  }

  // ===== per-frame animation =====
  function update(dt, t, info = {}) {
    for (const sw of swings) sw.g.rotation.z = Math.sin(t * 1.7 + sw.phase) * 0.2;
    waterL.scale.setScalar(1 + Math.sin(t * 1.1) * 0.03);
    waterL.rotation.z = t * 0.05;
    kid.pose(info.kickT === undefined ? -1 : info.kickT, t);
    route.golfer.pose({ wave: info.golferWave ? 1 : 0, swingT: info.golferSwingT === undefined ? -1 : info.golferSwingT, t });
    cavern.update(dt, t, info);
  }

  function resetActors() {
    route.flag.visible = true;
  }

  return {
    solids, surfaces, groundInfo, groundHeight, confine, water,
    playset: ctx.playset,
    tee: route.tee, hole: route.hole,
    golfer: route.golfer, golferPos: route.golferPos,
    kid, kidPos: KID_POS,
    cavern,
    update, resetActors,
    setFlag(visible) { route.flag.visible = visible; },
  };
}
