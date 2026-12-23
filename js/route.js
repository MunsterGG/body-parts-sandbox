// The route east: hill, the fence with a gap under it, the dirt road with a
// creek bridge, the closed mountain gate, and the golf course with tee and hole.
import * as THREE from 'three';
import { C, mat, G, beam, makeBannerTexture, buildSign } from './build.js';
import { makeGolfer } from './actors.js';

export const HILL = { x: 22.5, z: 8.6, R: 7.6, H: 2.05 };
export const TEE = { x: 60, z: 10, r: 1.45 };
export const HOLE = { x: 86, z: 10, r: 0.65 };

export function buildRoute(scene, b, ctx) {
  const { colBox, colCyl, surf } = ctx;

  // ---------------- hill near the playground ----------------
  hillsPush(ctx, HILL);
  {
    const R = HILL.R;
    const geo = new THREE.PlaneGeometry(R * 2, R * 2, 30, 30);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const r2 = (px * px + py * py) / (R * R);
      pos.setZ(i, r2 < 1 ? HILL.H * (1 - r2) * (1 - r2) + 0.03 : 0.03);
    }
    geo.computeVertexNormals();
    const mound = new THREE.Mesh(geo, mat(C.grassH));
    mound.rotation.x = -Math.PI / 2;
    mound.position.set(HILL.x, 0, HILL.z);
    mound.receiveShadow = true;
    scene.add(mound);
  }
  // stepping-stone trail from the playground east gate, over the hill, to the fence gap
  {
    const pts = [[15.6, 0.8], [17.4, 2.2], [19.2, 4.0], [21.2, 6.2], [23.2, 8.6], [25.4, 10.2], [27.8, 10.4], [30.0, 10.0]];
    pts.forEach(([x, z], i) => {
      const dx = x - HILL.x;
      const dz = z - HILL.z;
      const r2 = (dx * dx + dz * dz) / (HILL.R * HILL.R);
      const h = r2 < 1 ? HILL.H * (1 - r2) * (1 - r2) : 0;
      b.cyl(C.dirtLight, x, h + 0.045, z, 1.7, 0.05, 0, 0.5 + i * 0.4, 0, 'cyl6');
    });
  }
  buildSign(scene, 15.9, 2.4, -Math.PI / 2 - 0.35, ['Dirt road →', 'Over the hill,' , 'duck the fence!'], ctx);

  // ---------------- fence with a gap underneath (park east boundary, x = 32) ----------------
  {
    for (const pz of [7.05, 12.95]) {
      b.box(C.woodDark, 32, 1.5, pz, 0.22, 3.0, 0.22);
      b.add('cone', C.woodDark, 32, 3.1, pz, 0.3, 0.2, 0.3);
      colCyl(32, pz, 0.17, 0, 3.0, 'wood');
    }
    // Low rails: the gap under them is 0.9 high, just right for a rolling head.
    b.box(C.wood, 32, 1.04, 10, 0.14, 0.2, 6.0);
    colBox(31.9, 32.1, 7, 13, 0.94, 1.14, 'wood');
    b.box(C.wood, 32, 1.54, 10, 0.14, 0.2, 6.0);
    colBox(31.9, 32.1, 7, 13, 1.44, 1.64, 'wood');
    // Board sign over the top
    b.box(C.woodDark, 32, 2.12, 10, 0.12, 0.76, 3.5);
    colBox(31.9, 32.1, 8.25, 11.75, 1.74, 2.5, 'wood');
    const tex = makeBannerTexture(['GOLF COURSE →', 'duck under!']);
    for (const [xx, ry] of [[31.92, -Math.PI / 2], [32.08, Math.PI / 2]]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.68), new THREE.MeshBasicMaterial({ map: tex }));
      face.position.set(xx, 2.12, 10);
      face.rotation.y = ry;
      scene.add(face);
    }
  }

  // ---------------- corridor rail fences (x 32 .. 52) ----------------
  function railFence(x1, z1, x2, z2, color = C.wood) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const L = Math.hypot(dx, dz);
    if (L < 0.2) return;
    const ux = dx / L;
    const uz = dz / L;
    const ry = Math.atan2(-uz, ux);
    const posts = Math.max(1, Math.round(L / 2.2));
    for (let i = 0; i <= posts; i++) {
      const t = (L * i) / posts;
      b.box(C.woodDark, x1 + ux * t, 0.62, z1 + uz * t, 0.16, 1.24, 0.16, ry);
    }
    for (const rh of [0.5, 0.98]) b.box(color, (x1 + x2) / 2, rh, (z1 + z2) / 2, L, 0.1, 0.08, ry);
    if (Math.abs(dz) < 0.01) colBox(Math.min(x1, x2), Math.max(x1, x2), z1 - 0.11, z1 + 0.11, 0, 1.15, 'wood');
    else colBox(x1 - 0.11, x1 + 0.11, Math.min(z1, z2), Math.max(z1, z2), 0, 1.15, 'wood');
  }
  // north side (z = 4.6) with a gap for the closed mountain gate (x 42..46)
  railFence(32.1, 4.6, 42.0, 4.6);
  railFence(46.0, 4.6, 52.0, 4.6);
  // south side (z = 15.4) with a gap where the creek runs
  railFence(32.1, 15.4, 38.8, 15.4);
  railFence(43.4, 15.4, 52.0, 15.4);

  // ---------------- mountain gate: reachable, signposted, closed for now ----------------
  {
    const gx1 = 42.0, gx2 = 46.0, gz = 4.55;
    for (const px of [gx1, gx2]) {
      b.box(C.woodDark, px, 1.25, gz, 0.24, 2.5, 0.24);
      b.add('cone', C.woodDark, px, 2.62, gz, 0.34, 0.24, 0.34);
      colCyl(px, gz, 0.2, 0, 2.5, 'wood');
    }
    // crossed planks
    for (let i = 0; i < 5; i++) {
      const px = gx1 + 0.45 + i * 0.78;
      b.box(C.wood, px, 0.62, gz, 0.3, 1.2, 0.09, 0, 0, i % 2 ? 0.22 : -0.22);
    }
    b.box(C.woodLight, (gx1 + gx2) / 2, 1.2, gz + 0.06, gx2 - gx1, 0.16, 0.1);
    colBox(gx1, gx2, gz - 0.15, gz + 0.15, 0, 1.95, 'wood');
    // sign above the gate
    b.box(C.woodDark, (gx1 + gx2) / 2, 2.16, gz + 0.04, 3.5, 0.82, 0.1);
    const tex = makeBannerTexture(['MOUNTAIN MINES ↑', 'Left Arm lives up there · opening soon']);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.76), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.set((gx1 + gx2) / 2, 2.16, gz + 0.1);
    scene.add(face);
    // boulders piled behind the gate
    for (const [rx, rz, s] of [[43.0, 3.4, 1.9], [44.6, 3.0, 2.3], [45.5, 3.8, 1.6], [43.8, 2.2, 1.5], [44.2, 4.0, 1.1]]) {
      b.add('rock', (rx + rz) % 2 < 1 ? C.rock : C.rockD, rx, s * 0.32, rz, s, s * 0.9, s, rx, rz * 2, 0.2);
    }
    // dirt trail to the gate
    b.box(C.dirt, 44, 0.021, 6.6, 2.2, 0.04, 4.2);
    // distant mountains behind the gate (backdrop for the later mountain area)
    for (const [mx, mz, r, h, col] of [[44, -26, 15, 21, '#8d99a6'], [28, -34, 13, 16, '#9aa6b2'], [62, -32, 14, 19, '#8d99a6'], [10, -40, 12, 13, '#a5b0bb']]) {
      b.add('cone', col, mx, h / 2, mz, r * 2, h, r * 2, 0, 0.6, 0);
      b.add('cone', '#f4f8fb', mx, h - h * 0.13, mz, r * 0.62, h * 0.26, r * 0.62, 0, 0.6, 0);
    }
  }

  // ---------------- dirt road ----------------
  {
    b.box(C.dirt, 43.0, 0.02, 10, 22.4, 0.04, 4.2);
    // ruts and lighter centre
    b.box(C.dirtLight, 43.0, 0.042, 10, 22.0, 0.012, 0.5);
    for (const z of [8.55, 11.45]) b.box(C.dirtDark, 43.0, 0.043, z, 22.0, 0.012, 0.22);
    // pebbles
    const peb = [[33.5, 8.6], [35.2, 11.5], [37.2, 9.0], [45.6, 10.9], [48.9, 8.7], [51.0, 11.3], [52.6, 9.4], [53.6, 11.8], [46.4, 8.4], [50.2, 12.4]];
    peb.forEach(([x, z], i) => b.add('rock', i % 2 ? C.rockD : C.rock, x, 0.07, z, 0.26, 0.16, 0.22, 0, i, 0));

    // crates to bonk into (wood) and a barrel (metal)
    const crate = (x, z, y, s) => {
      b.box(C.wood, x, y + s / 2, z, s, s, s);
      b.box(C.woodDark, x, y + s / 2, z, s + 0.04, 0.08, s + 0.04);
      colBox(x - s / 2, x + s / 2, z - s / 2, z + s / 2, y, y + s, 'wood');
      surf(x - s / 2, x + s / 2, z - s / 2, z + s / 2, y + s, y + s, 'wood');
    };
    crate(47.4, 12.1, 0, 0.64);
    crate(46.65, 12.35, 0, 0.64);
    crate(47.05, 12.2, 0.64, 0.56);
    b.cyl(C.metalD, 36.0, 0.35, 7.9, 0.62, 0.7);
    b.cyl(C.metal, 36.0, 0.62, 7.9, 0.66, 0.06);
    b.cyl(C.metalD, 36.0, 0.2, 7.9, 0.66, 0.08);
    colCyl(36.0, 7.9, 0.34, 0, 0.7, 'metal');
    // hay bale (soft)
    b.cyl(C.yellow, 50.2, 0.4, 6.3, 0.82, 0.8, Math.PI / 2, 0.4, 0);
    colCyl(50.2, 6.3, 0.42, 0, 0.8, 'sand');
  }

  // ---------------- creek + wooden bridge (platforming on the road) ----------------
  {
    const deckTop = 0.95;
    const cx1 = 39.3, cx2 = 42.7, cz1 = 8.3, cz2 = 11.7;
    // creek water
    b.box(C.water, 41.0, 0.045, 10, 3.6, 0.045, 10.4);
    b.box(C.waterL, 41.0, 0.075, 10, 2.2, 0.02, 9.0);
    ctx.water.push({ x1: 39.2, x2: 42.8, z1: 4.8, z2: 15.2, y: 0.1, name: 'creek' });
    for (const [sx, sz, s] of [[39.3, 6.2, 0.9], [42.7, 7.0, 0.8], [39.4, 13.4, 0.85], [42.6, 12.6, 0.95], [41.0, 14.6, 0.7]]) {
      b.add('rock', sx < 41 ? C.rock : C.rockD, sx, 0.16, sz, s, 0.5, s, sx, sz, 0.3);
    }
    // ramps up and down
    const mkRamp = (x1, x2, yA, yB) => {
      const zc = 10, w = 3.4;
      const len = Math.hypot(x2 - x1, yB - yA);
      const ang = Math.atan2(yB - yA, x2 - x1);
      b.box(C.woodLight, (x1 + x2) / 2, (yA + yB) / 2 - 0.05, zc, len, 0.1, w, 0, 0, ang);
      for (let i = 0; i < 5; i++) {
        const t = (i + 0.5) / 5;
        const px = x1 + (x2 - x1) * t;
        const py = yA + (yB - yA) * t;
        b.box(C.woodDark, px, py + 0.012, zc, 0.07, 0.03, w - 0.2, 0, 0, ang);
      }
      for (const sz of [zc - w / 2 + 0.08, zc + w / 2 - 0.08]) {
        b.box(C.wood, (x1 + x2) / 2, (yA + yB) / 2 - 0.2, sz, len, 0.14, 0.12, 0, 0, ang);
      }
      surf(Math.min(x1, x2), Math.max(x1, x2), zc - w / 2, zc + w / 2, yA, yB, 'wood');
    };
    mkRamp(37.5, cx1, 0.05, deckTop);
    mkRamp(cx2, 44.5, deckTop, 0.05);
    // deck with planks, rails and posts
    for (let i = 0; i < 9; i++) {
      const px = cx1 + (cx2 - cx1) * ((i + 0.5) / 9);
      b.box(i % 2 ? C.wood : C.woodLight, px, deckTop - 0.06, 10, (cx2 - cx1) / 9 - 0.03, 0.12, 3.4);
    }
    colBox(cx1, cx2, cz1, cz2, 0.8, deckTop, 'wood');
    surf(cx1, cx2, cz1, cz2, deckTop, deckTop, 'wood');
    for (const sz of [cz1 + 0.06, cz2 - 0.06]) {
      b.box(C.woodDark, (cx1 + cx2) / 2, deckTop + 0.24, sz, cx2 - cx1, 0.1, 0.1);
      colBox(cx1, cx2, sz - 0.07, sz + 0.07, deckTop, deckTop + 0.46, 'wood');
      for (const px of [cx1 + 0.1, (cx1 + cx2) / 2, cx2 - 0.1]) {
        b.box(C.woodDark, px, deckTop + 0.22, sz, 0.13, 0.5, 0.13);
        if (px !== (cx1 + cx2) / 2) b.cyl(C.woodDark, px, 0.4, sz, 0.16, 0.8);
      }
    }
  }

  // ---------------- golf course ----------------
  let flag;
  {
    // white boundary fence: x 52..101, z -3..25, opening on the west side at z 7..13
    const whiteFence = (x1, z1, x2, z2) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const L = Math.hypot(dx, dz);
      const ux = dx / L;
      const uz = dz / L;
      const ry = Math.atan2(-uz, ux);
      const n = Math.max(1, Math.round(L / 2.6));
      for (let i = 0; i <= n; i++) {
        const t = (L * i) / n;
        b.box('#f6f3ea', x1 + ux * t, 0.55, z1 + uz * t, 0.18, 1.1, 0.18, ry);
        b.add('cone', '#f6f3ea', x1 + ux * t, 1.18, z1 + uz * t, 0.24, 0.16, 0.24);
      }
      for (const rh of [0.42, 0.86]) b.box('#ffffff', (x1 + x2) / 2, rh, (z1 + z2) / 2, L, 0.1, 0.07, ry);
      if (Math.abs(dz) < 0.01) colBox(Math.min(x1, x2), Math.max(x1, x2), z1 - 0.1, z1 + 0.1, 0, 1.05, 'wood');
      else colBox(x1 - 0.1, x1 + 0.1, Math.min(z1, z2), Math.max(z1, z2), 0, 1.05, 'wood');
    };
    whiteFence(52, -3, 101, -3);
    whiteFence(52, 25, 101, 25);
    whiteFence(101, -3, 101, 25);
    whiteFence(52, -3, 52, 7);
    whiteFence(52, 13, 52, 25);

    // fairway stripes from tee to green
    for (let i = 0; i < 13; i++) {
      const px = 57 + i * 2.15;
      b.box(i % 2 ? C.fairway : C.green, px, 0.018, 10, 2.15, 0.036, 9.2);
    }
    // green and fringe
    const fringe = new THREE.Mesh(new THREE.CircleGeometry(4.5, 36), mat(C.fringe));
    fringe.rotation.x = -Math.PI / 2;
    fringe.position.set(HOLE.x, 0.012, HOLE.z);
    fringe.receiveShadow = true;
    scene.add(fringe);
    const green = new THREE.Mesh(new THREE.CircleGeometry(3.7, 36), mat(C.green));
    green.rotation.x = -Math.PI / 2;
    green.position.set(HOLE.x, 0.026, HOLE.z);
    green.receiveShadow = true;
    scene.add(green);

    // tee box and markers
    b.box(C.green, TEE.x, 0.022, TEE.z, 2.4, 0.044, 2.0);
    b.box(C.fairway, TEE.x, 0.03, TEE.z, 2.0, 0.02, 1.6);
    b.add('cone', C.red, TEE.x, 0.16, TEE.z - 1.35, 0.26, 0.32, 0.26);
    b.add('cone', C.yellow, TEE.x, 0.16, TEE.z + 1.35, 0.26, 0.32, 0.26);
    // a spare ball on a little peg
    b.cyl(C.white, TEE.x + 0.55, 0.07, TEE.z + 0.1, 0.04, 0.1);
    b.sph(C.white, TEE.x + 0.55, 0.17, TEE.z + 0.1, 0.11);

    // bunkers (sand)
    for (const [bx, bz, rx, rz] of [[73, 4.3, 2.3, 1.35], [79.6, 16.0, 2.1, 1.25]]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat(C.bunker));
      m.rotation.x = -Math.PI / 2;
      m.position.set(bx, 0.045, bz);
      m.scale.set(rx, rz, 1);
      m.receiveShadow = true;
      scene.add(m);
      surf(bx - rx + 0.35, bx + rx - 0.35, bz - rz + 0.3, bz + rz - 0.3, 0.046, 0.046, 'sand');
    }

    // water hazard pond (east-south side, off the fairway)
    const pond = new THREE.Mesh(new THREE.CircleGeometry(2.6, 30), mat(C.water));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(69, 0.04, 20.4);
    scene.add(pond);
    ctx.water.push({ x1: 66.6, x2: 71.4, z1: 18.2, z2: 22.6, y: 0.1, name: 'pond' });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      b.add('rock', i % 2 ? C.rock : C.rockD, 69 + Math.cos(a) * 2.75, 0.13, 20.4 + Math.sin(a) * 2.75, 0.7, 0.4, 0.66, 0, a * 2, 0);
    }

    // hole, rim and flag (the flag is hidden once the head goes in)
    const holeDisc = new THREE.Mesh(new THREE.CircleGeometry(HOLE.r, 28), new THREE.MeshBasicMaterial({ color: '#17120d' }));
    holeDisc.rotation.x = -Math.PI / 2;
    holeDisc.position.set(HOLE.x, 0.05, HOLE.z);
    scene.add(holeDisc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(HOLE.r + 0.06, 0.045, 8, 28), mat(C.white));
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(HOLE.x, 0.055, HOLE.z);
    scene.add(rim);

    flag = new THREE.Group();
    flag.position.set(HOLE.x, 0.05, HOLE.z);
    scene.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.9, 8), mat(C.white));
    pole.position.y = 1.45;
    pole.castShadow = true;
    flag.add(pole);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.46, 0.035), mat(C.red));
    cloth.position.set(0.42, 2.58, 0);
    cloth.castShadow = true;
    flag.add(cloth);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(C.yellow));
    knob.position.y = 2.94;
    flag.add(knob);

    // a few trees and bushes around the edges
    for (const [tx, tz, ts] of [[54.4, 21.8, 1.0], [61, 23.1, 1.05], [68.5, 23.2, 0.95], [76, 22.4, 1.0], [84.5, 22.8, 1.0], [93, 22, 1.05],
      [98.4, 16.5, 1.0], [98.4, 5.5, 0.95], [95, -1.3, 1.0], [86, -1.5, 0.95], [76.5, -1.2, 1.0], [67, -1.1, 0.95], [55.2, 1.6, 1.0], [54.2, 4.2, 0.9]]) {
      ctx.addTree(tx, tz, ts, false);
    }
    for (const [bx, bz, s] of [[53.6, 18.6, 0.8], [64, 2.2, 0.8], [74, 19.4, 0.75], [92, 19.5, 0.85], [97.5, 10, 0.8], [90, -1.8, 0.8], [70, -2.0, 0.8]]) {
      b.leaf(C.greenD, bx, 0.4 * s, bz, 1.7 * s, 1.2 * s, 1.6 * s, bx);
      b.leaf(C.green, bx + 0.5 * s, 0.36 * s, bz + 0.25 * s, 1.2 * s, 1.0 * s, 1.15 * s, bz);
    }

    // distance marker posts beside the fairway
    for (const [mx, label] of [[66, '200'], [74, '150'], [82, '100']]) {
      for (const mz of [5.2, 14.8]) {
        b.box(C.white, mx, 0.5, mz, 0.12, 1.0, 0.12);
        b.box(C.red, mx, 1.0, mz, 0.34, 0.24, 0.06);
        colCyl(mx, mz, 0.1, 0, 1.0, 'wood');
      }
      void label;
    }

    // a bench by the tee for the golfer's bag
    b.box(C.wood, 56.6, 0.46, 14.2, 1.5, 0.08, 0.45, 0.5);
    for (const sx of [-0.6, 0.6]) {
      const px = 56.6 + sx * Math.cos(0.5);
      const pz = 14.2 + sx * Math.sin(0.5);
      b.box(C.woodDark, px, 0.23, pz, 0.09, 0.46, 0.4, 0.5);
    }
    colBox(55.8, 57.4, 13.5, 14.9, 0, 0.52, 'wood');
    // golf bag with clubs
    b.cyl(C.red, 56.4, 0.6, 14.25, 0.34, 0.9);
    b.cyl(C.dark, 56.4, 1.07, 14.25, 0.3, 0.05);
    for (const [ox, oz, col] of [[-0.08, 0.03, C.metal], [0.07, -0.04, C.metalD], [0.02, 0.09, C.yellow]]) {
      b.cyl(col, 56.4 + ox, 1.35, 14.25 + oz, 0.035, 0.72, 0.12, 0, ox * 2.2);
    }
  }

  // ---------------- the tee man ----------------
  const golfer = makeGolfer();
  const golferPos = { x: 58.3, z: 11.5 };
  golfer.group.position.set(golferPos.x, 0, golferPos.z);
  golfer.group.rotation.y = Math.atan2(TEE.x - golferPos.x, TEE.z - golferPos.z);
  scene.add(golfer.group);
  colCyl(golferPos.x, golferPos.z, 0.36, 0, 1.8, 'ground');

  return { tee: TEE, hole: HOLE, flag, golfer, golferPos };
}

function hillsPush(ctx, h) {
  ctx.hills.push({ x: h.x, z: h.z, R: h.R, H: h.H, mat: 'ground' });
}
