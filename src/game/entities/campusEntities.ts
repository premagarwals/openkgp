import * as THREE from 'three';
import { createRng, lowPolyMat, polylineLength, samplePolyline } from '../utils';
import { getRealArterialPaths, getRealPedestrianPaths } from '../data/campusData';

interface PathWalker {
  root: THREE.Group;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  path: [number, number][];
  len: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  offset: number;
  phase: number;
}

interface PathVehicle {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  path: [number, number][];
  len: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  offset: number;
}

interface DogState {
  root: THREE.Group;
  body: THREE.Group;
  tail: THREE.Mesh;
  legs: THREE.Mesh[];
  hx: number;
  hz: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  state: 'trot' | 'rest';
  timer: number;
  phase: number;
}

export interface CampusEntitiesHandle {
  group: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  update: (time: number, dt: number) => void;
}

function makeWheel(r = 0.42, w = 0.24): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, w, 8);
  g.rotateZ(Math.PI / 2);
  return new THREE.Mesh(g, lowPolyMat(0x1f2328));
}

/**
 * Populates the real 1:1 IIT Kharagpur road network with pedestrians, cyclists,
 * campus shuttle buses, totos/e-rickshaws, cars, and campus dogs!
 */
export function buildCampusEntities(): CampusEntitiesHandle {
  const group = new THREE.Group();
  group.name = 'real_entities';
  const rng = createRng(721302);

  const arterial = getRealArterialPaths();
  const pedPaths = getRealPedestrianPaths();

  const headlightMat = lowPolyMat(0xfff9db, { emissive: 0xffe49c, emissiveIntensity: 0, roughness: 0.2 });
  const tailMat = lowPolyMat(0xef4444, { emissive: 0x991b1b, emissiveIntensity: 0.5 });
  const glassMat = lowPolyMat(0x3a556a, { roughness: 0.15, metalness: 0.35 });

  // =========================================================================
  // 1. REAL-ROAD PEDESTRIANS (105 students across Scholars' Ave, PAN, Halls)
  // =========================================================================
  const shirtColors = [0x2563eb, 0xdc2626, 0x16a34a, 0x7c3aed, 0xea580c, 0x0891b2, 0xdb2777, 0xf8fafc, 0x334155, 0xca8a04];
  const skinColors = [0xd49b72, 0xc6885d, 0xe0b18c, 0xa86f49];
  const legGeo = new THREE.BoxGeometry(0.18, 0.72, 0.18);
  legGeo.translate(0, -0.36, 0);
  const armGeo = new THREE.BoxGeometry(0.16, 0.56, 0.16);
  armGeo.translate(0, -0.26, 0);
  const torsoGeo = new THREE.BoxGeometry(0.5, 0.64, 0.28);
  const headGeo = new THREE.BoxGeometry(0.38, 0.38, 0.38);

  const walkers: PathWalker[] = [];
  for (let i = 0; i < 105; i++) {
    const path = pedPaths[Math.floor(rng() * pedPaths.length)];
    if (!path) continue;
    const root = new THREE.Group();
    const skinMat = lowPolyMat(skinColors[i % skinColors.length]);
    const legL = new THREE.Mesh(legGeo, lowPolyMat(0x1f2937));
    legL.position.set(-0.12, 0.76, 0);
    const legR = new THREE.Mesh(legGeo, lowPolyMat(0x1f2937));
    legR.position.set(0.12, 0.76, 0);
    const torso = new THREE.Mesh(torsoGeo, lowPolyMat(shirtColors[i % shirtColors.length]));
    torso.position.y = 1.1;
    const armL = new THREE.Mesh(armGeo, skinMat);
    armL.position.set(-0.34, 1.38, 0);
    const armR = new THREE.Mesh(armGeo, skinMat);
    armR.position.set(0.34, 1.38, 0);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.66;
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.15, 0.41), lowPolyMat(0x1d1814));
    hair.position.y = 1.84;
    root.add(legL, legR, torso, armL, armR, head, hair);
    if (rng() > 0.35) {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.42, 0.18), lowPolyMat(0x334155));
      pack.position.set(0, 1.12, -0.21);
      root.add(pack);
    }
    group.add(root);
    walkers.push({
      root,
      legL,
      legR,
      armL,
      armR,
      path,
      len: polylineLength(path, false),
      t: rng(),
      dir: rng() > 0.5 ? 1 : -1,
      speed: 1.6 + rng() * 1.4,
      offset: (rng() > 0.5 ? 1 : -1) * (4.2 + rng() * 1.2),
      phase: rng() * Math.PI * 2,
    });
  }

  // =========================================================================
  // 2. VEHICLES & CYCLISTS ON REAL ARTERIAL ROADS
  // =========================================================================
  const vehicles: PathVehicle[] = [];

  // 6 Campus Shuttle Buses
  for (let i = 0; i < 6; i++) {
    const path = arterial[i % arterial.length];
    if (!path) continue;
    const root = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.35, 7.6), lowPolyMat(0xf4f1ea));
    body.position.y = 1.65;
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.65, 7.64), lowPolyMat(0x1d4ed8));
    stripe.position.y = 1.3;
    const wins = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.85, 6.2), glassMat);
    wins.position.y = 2.18;
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.25, 0.14), headlightMat);
    hlL.position.set(-0.85, 0.9, 3.82);
    const hlR = hlL.clone();
    hlR.position.x = 0.85;
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.12), tailMat);
    tl.position.set(0, 0.95, -3.82);
    root.add(body, stripe, wins, hlL, hlR, tl);
    const wheels: THREE.Object3D[] = [];
    for (const [wx, wz] of [[-1.32, 2.2], [1.32, 2.2], [-1.32, -2.2], [1.32, -2.2]]) {
      const w = makeWheel(0.5, 0.34);
      w.position.set(wx, 0.5, wz);
      root.add(w);
      wheels.push(w);
    }
    group.add(root);
    vehicles.push({
      root,
      wheels,
      path,
      len: polylineLength(path, false),
      t: rng(),
      dir: i % 2 === 0 ? 1 : -1,
      speed: 9.5,
      offset: i % 2 === 0 ? 2.4 : -2.4,
    });
  }

  // 12 Green-Yellow Totos / E-Rickshaws
  for (let i = 0; i < 12; i++) {
    const path = arterial[(i * 3) % arterial.length];
    if (!path) continue;
    const root = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 2.6), lowPolyMat(i % 2 === 0 ? 0x16a34a : 0x059669));
    chassis.position.y = 0.7;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 2.35), lowPolyMat(0xfacc15));
    canopy.position.set(0, 1.88, -0.05);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.12), headlightMat);
    hl.position.set(0, 0.78, 1.32);
    root.add(chassis, canopy, hl);
    const wf = makeWheel(0.32, 0.18);
    wf.position.set(0, 0.32, 1.08);
    const wrl = makeWheel(0.34, 0.2);
    wrl.position.set(-0.74, 0.34, -0.78);
    const wrr = makeWheel(0.34, 0.2);
    wrr.position.set(0.74, 0.34, -0.78);
    root.add(wf, wrl, wrr);
    group.add(root);
    vehicles.push({
      root,
      wheels: [wf, wrl, wrr],
      path,
      len: polylineLength(path, false),
      t: rng(),
      dir: i % 2 === 0 ? 1 : -1,
      speed: 7.5 + rng() * 1.5,
      offset: i % 2 === 0 ? 2.5 : -2.5,
    });
  }

  // 10 Campus Cars
  const carColors = [0xdc2626, 0xe5e7eb, 0x3b82f6, 0x475569, 0xf59e0b];
  for (let i = 0; i < 10; i++) {
    const path = arterial[(i * 2 + 1) % arterial.length];
    if (!path) continue;
    const root = new THREE.Group();
    const col = carColors[i % carColors.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 4.1), lowPolyMat(col, { roughness: 0.45 }));
    body.position.y = 0.68;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 2.15), lowPolyMat(col));
    cabin.position.set(0, 1.32, -0.2);
    const winB = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 1.9), glassMat);
    winB.position.set(0, 1.3, -0.2);
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), headlightMat);
    hlL.position.set(-0.66, 0.72, 2.06);
    const hlR = hlL.clone();
    hlR.position.x = 0.66;
    root.add(body, cabin, winB, hlL, hlR);
    const wheels: THREE.Object3D[] = [];
    for (const [wx, wz] of [[-0.96, 1.25], [0.96, 1.25], [-0.96, -1.25], [0.96, -1.25]]) {
      const w = makeWheel(0.36, 0.24);
      w.position.set(wx, 0.36, wz);
      root.add(w);
      wheels.push(w);
    }
    group.add(root);
    vehicles.push({
      root,
      wheels,
      path,
      len: polylineLength(path, false),
      t: rng(),
      dir: i % 2 === 0 ? 1 : -1,
      speed: 11.5 + rng() * 2.5,
      offset: i % 2 === 0 ? 2.4 : -2.4,
    });
  }

  // 34 Campus Cyclists
  const wheelGeo = new THREE.TorusGeometry(0.38, 0.055, 5, 10);
  const tireMat = lowPolyMat(0x1f2328);
  const bikeCols = [0xe11d48, 0x2563eb, 0x16a34a, 0x111827, 0xf97316, 0x06b6d4];
  for (let i = 0; i < 34; i++) {
    const path = arterial[i % arterial.length];
    if (!path) continue;
    const root = new THREE.Group();
    const wf = new THREE.Mesh(wheelGeo, tireMat);
    wf.rotation.y = Math.PI / 2;
    wf.position.set(0, 0.4, 0.6);
    const wr = new THREE.Mesh(wheelGeo, tireMat);
    wr.rotation.y = Math.PI / 2;
    wr.position.set(0, 0.4, -0.6);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 1.05), lowPolyMat(bikeCols[i % bikeCols.length]));
    frame.position.set(0, 0.66, 0);
    const rider = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.28), lowPolyMat(shirtColors[i % shirtColors.length]));
    rider.position.set(0, 1.32, -0.14);
    rider.rotation.x = 0.28;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), lowPolyMat(skinColors[i % skinColors.length]));
    head.position.set(0, 1.82, 0.02);
    root.add(wf, wr, frame, rider, head);
    group.add(root);
    vehicles.push({
      root,
      wheels: [wf, wr],
      path,
      len: polylineLength(path, false),
      t: rng(),
      dir: i % 2 === 0 ? 1 : -1,
      speed: 5.2 + rng() * 2.4,
      offset: i % 2 === 0 ? 3.5 : -3.5,
    });
  }

  // =========================================================================
  // 3. CAMPUS DOGS AT REAL KGP HANGOUTS (Main Bldg, Tikka, TSG, TechM, Halls)
  // =========================================================================
  const dogHomes: [number, number][] = [
    [-64, 14], [-58, 42], [-272, 272], [-252, 312], [-358, 32],
    [-420, -148], [-642, 178], [-765, 58], [-985, 536], [-946, 312],
    [-965, -72], [-1125, -36], [-1015, -152], [-820, -154], [-612, -176],
    [-376, -212], [-192, -184], [-278, 152], [-392, 152], [96, 282],
    [144, 250], [586, 272], [472, 4], [10, -264], [-490, 156], [-1415, 318],
  ];
  const furColors = [0xc68a4d, 0xd9b382, 0x8b5a2b, 0x2b2927, 0xe6d8c3];
  const dogs: DogState[] = [];
  const dLegGeo = new THREE.BoxGeometry(0.11, 0.36, 0.11);
  dLegGeo.translate(0, -0.18, 0);

  dogHomes.forEach(([hx, hz], i) => {
    const fm = lowPolyMat(furColors[i % furColors.length]);
    const root = new THREE.Group();
    const body = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.92), fm);
    torso.position.y = 0.48;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.34), fm);
    head.position.set(0, 0.72, 0.5);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.42), fm);
    tail.position.set(0, 0.62, -0.56);
    tail.rotation.x = 0.65;
    const legs: THREE.Mesh[] = [[-0.14, 0.32], [0.14, 0.32], [-0.14, -0.32], [0.14, -0.32]].map(([lx, lz]) => {
      const l = new THREE.Mesh(dLegGeo, fm);
      l.position.set(lx, 0.38, lz);
      body.add(l);
      return l;
    });
    body.add(torso, head, tail);
    root.add(body);
    root.position.set(hx, 0, hz);
    group.add(root);
    dogs.push({
      root,
      body,
      tail,
      legs,
      hx,
      hz,
      x: hx,
      z: hz,
      tx: hx + (rng() - 0.5) * 18,
      tz: hz + (rng() - 0.5) * 18,
      state: rng() > 0.35 ? 'trot' : 'rest',
      timer: 2 + rng() * 5,
      phase: rng() * Math.PI * 2,
    });
  });

  const update = (time: number, dt: number) => {
    for (const w of walkers) {
      w.t += (w.speed * dt * w.dir) / (w.len || 1);
      if (w.t > 1) { w.t = 1; w.dir = -1; }
      else if (w.t < 0) { w.t = 0; w.dir = 1; }
      const s = samplePolyline(w.path, false, w.t);
      const nx = -s.dz;
      const nz = s.dx;
      w.root.position.set(s.x + nx * w.offset, 0.14, s.z + nz * w.offset);
      w.root.rotation.y = Math.atan2(s.dx * w.dir, s.dz * w.dir);
      w.phase += dt * w.speed * 3.0;
      const sw = Math.sin(w.phase) * 0.55;
      w.legL.rotation.x = sw;
      w.legR.rotation.x = -sw;
      w.armL.rotation.x = -sw * 0.6;
      w.armR.rotation.x = sw * 0.6;
    }

    for (const v of vehicles) {
      v.t += (v.speed * dt * v.dir) / (v.len || 1);
      if (v.t > 1) { v.t = 1; v.dir = -1; v.offset = -v.offset; }
      else if (v.t < 0) { v.t = 0; v.dir = 1; v.offset = -v.offset; }
      const s = samplePolyline(v.path, false, v.t);
      const nx = -s.dz;
      const nz = s.dx;
      v.root.position.set(s.x + nx * v.offset, 0.17, s.z + nz * v.offset);
      v.root.rotation.y = Math.atan2(s.dx * v.dir, s.dz * v.dir);
      for (const wh of v.wheels) wh.rotation.x += v.speed * dt * 2.1;
    }

    for (const d of dogs) {
      d.timer -= dt;
      d.tail.rotation.y = Math.sin(time * (d.state === 'trot' ? 11 : 4.5) + d.phase) * 0.5;
      if (d.state === 'rest') {
        d.body.position.y += (-0.15 - d.body.position.y) * Math.min(1, dt * 6);
        for (const l of d.legs) l.rotation.x *= 0.85;
        if (d.timer <= 0) {
          d.state = 'trot';
          d.timer = 4 + Math.random() * 5;
          d.tx = d.hx + (Math.random() - 0.5) * 20;
          d.tz = d.hz + (Math.random() - 0.5) * 20;
        }
        continue;
      }
      d.body.position.y += (0 - d.body.position.y) * Math.min(1, dt * 6);
      const dx = d.tx - d.x;
      const dz = d.tz - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1 || d.timer <= 0) {
        d.state = Math.random() < 0.45 ? 'rest' : 'trot';
        d.timer = 3 + Math.random() * 5;
        d.tx = d.hx + (Math.random() - 0.5) * 20;
        d.tz = d.hz + (Math.random() - 0.5) * 20;
      } else {
        d.x += (dx / dist) * 2.5 * dt;
        d.z += (dz / dist) * 2.5 * dt;
        d.root.position.set(d.x, 0, d.z);
        d.root.rotation.y = Math.atan2(dx, dz);
        d.phase += dt * 11;
        const s = Math.sin(d.phase) * 0.55;
        d.legs[0].rotation.x = s;
        d.legs[1].rotation.x = -s;
        d.legs[2].rotation.x = -s;
        d.legs[3].rotation.x = s;
      }
    }
  };

  update(0, 0.016);
  return { group, headlightMat, update };
}
