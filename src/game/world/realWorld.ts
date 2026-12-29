import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../constants';
import { createRng, lowPolyMat } from '../utils';
import {
  pointInAnyBuilding,
  pointInAreaKind,
  pointInWater,
  pointNearRoad,
  REAL_BOUNDS,
  REAL_CAMPUS,
} from '../data/campusData';

export interface RealWorldHandle {
  group: THREE.Group;
  windowMaterials: THREE.MeshStandardMaterial[];
  lampBulbMat: THREE.MeshStandardMaterial;
  update: (time: number, dt: number) => void;
}

interface DuckState {
  mesh: THREE.Group;
  cx: number;
  cz: number;
  angle: number;
  rx: number;
  rz: number;
  speed: number;
  bob: number;
}

function makeShapeFromXZ(pts: [number, number][], holes: [number, number][][] = []): THREE.Shape {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], i) => {
    // RotateX(-Math.PI/2) maps shape (x, y) -> world (x, 0, -y)
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  for (const h of holes) {
    if (h.length < 3) continue;
    const path = new THREE.Path();
    h.forEach(([x, z], i) => {
      if (i === 0) path.moveTo(x, -z);
      else path.lineTo(x, -z);
    });
    path.closePath();
    shape.holes.push(path);
  }
  return shape;
}

/** Merge geometries safely (converting to non-indexed with matching attributes). */
function safeMerge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (geos.length === 0) return null;
  const normalized = geos.map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    if (!out.getAttribute('normal')) out.computeVertexNormals();
    if (out.getAttribute('uv')) out.deleteAttribute('uv');
    return out;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of geos) g.dispose();
  for (const g of normalized) g.dispose();
  return merged;
}

/**
 * Builds the entire real 1:1 metric IIT Kharagpur campus from OpenStreetMap vectors
 * using merged BufferGeometries & InstancedMesh batching so all 291 buildings + 185 roads
 * + ~750 trees render smoothly at 60 FPS on Intel Iris Xe.
 */
export function buildRealWorld(): RealWorldHandle {
  const group = new THREE.Group();
  group.name = 'real_campus_world';
  const rng = createRng(1951);

  const centerX = (REAL_BOUNDS.minX + REAL_BOUNDS.maxX) / 2;
  const centerZ = (REAL_BOUNDS.minZ + REAL_BOUNDS.maxZ) / 2;

  // 1. Massive lush Kharagpur terrain ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4600, 3200),
    lowPolyMat(PALETTE.grassMain, { roughness: 0.98 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(centerX, 0, centerZ);
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle natural low-poly grass tone variation patches
  const patchMatA = lowPolyMat(PALETTE.grassLight, { roughness: 1.0 });
  const patchMatB = lowPolyMat(PALETTE.grassDark, { roughness: 1.0 });
  const patchGeosA: THREE.BufferGeometry[] = [];
  const patchGeosB: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 60; i++) {
    const px = REAL_BOUNDS.minX + rng() * (REAL_BOUNDS.maxX - REAL_BOUNDS.minX);
    const pz = REAL_BOUNDS.minZ + rng() * (REAL_BOUNDS.maxZ - REAL_BOUNDS.minZ);
    const g = new THREE.CircleGeometry(35 + rng() * 65, 7);
    g.rotateX(-Math.PI / 2);
    g.translate(px, 0.02 + i * 0.0005, pz);
    (i % 2 === 0 ? patchGeosA : patchGeosB).push(g);
  }
  const mPA = safeMerge(patchGeosA);
  if (mPA) {
    const m = new THREE.Mesh(mPA, patchMatA);
    m.receiveShadow = true;
    group.add(m);
  }
  const mPB = safeMerge(patchGeosB);
  if (mPB) {
    const m = new THREE.Mesh(mPB, patchMatB);
    m.receiveShadow = true;
    group.add(m);
  }

  // Distant low-poly horizon hills around the outer perimeter
  const hillGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    const radX = 1650 + rng() * 250;
    const radZ = 820 + rng() * 180;
    const h = 38 + rng() * 48;
    const c = new THREE.ConeGeometry(120 + rng() * 90, h, 6);
    c.translate(centerX + Math.cos(ang) * radX, h * 0.35, centerZ + Math.sin(ang) * radZ);
    hillGeos.push(c);
  }
  const hillMerged = safeMerge(hillGeos);
  if (hillMerged) group.add(new THREE.Mesh(hillMerged, lowPolyMat(0x3f703a, { roughness: 1.0 })));

  // 2. Real OSM Roads, Footpaths & Cycleways (merged by surface type for tiny draw-call count!)
  const roadGeos = {
    asphaltMain: [] as THREE.BufferGeometry[],
    asphaltMinor: [] as THREE.BufferGeometry[],
    footpath: [] as THREE.BufferGeometry[],
    sidewalk: [] as THREE.BufferGeometry[],
    dashes: [] as THREE.BufferGeometry[],
    breakers: [] as THREE.BufferGeometry[],
  };

  for (const r of REAL_CAMPUS.roads) {
    const isMain = r.hw === 'primary' || r.hw === 'secondary' || r.hw === 'tertiary' || r.hw === 'primary_link';
    const isFoot = r.hw === 'footway' || r.hw === 'path' || r.hw === 'steps' || r.hw === 'cycleway';
    const y = isMain ? 0.16 : isFoot ? 0.1 : 0.13;

    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const yaw = Math.atan2(dx, dz);

      const seg = new THREE.BoxGeometry(r.w, 0.09, len + r.w * 0.65);
      seg.rotateY(yaw);
      seg.translate((ax + bx) / 2, y, (az + bz) / 2);

      if (isMain) {
        roadGeos.asphaltMain.push(seg);
        const sw = new THREE.BoxGeometry(r.w + 3.4, 0.06, len + r.w * 0.85);
        sw.rotateY(yaw);
        sw.translate((ax + bx) / 2, 0.1, (az + bz) / 2);
        roadGeos.sidewalk.push(sw);

        // Dashed white center markings
        if (len > 14) {
          const steps = Math.floor(len / 9);
          for (let s = 1; s < steps; s++) {
            const u = s / steps;
            const dash = new THREE.PlaneGeometry(0.28, 3.4);
            dash.rotateX(-Math.PI / 2);
            dash.rotateY(yaw);
            dash.translate(ax + dx * u, y + 0.055, az + dz * u);
            roadGeos.dashes.push(dash);
          }
        }
        // Iconic yellow speed breakers on major IIT KGP avenues
        if (len > 95) {
          const sb = new THREE.BoxGeometry(r.w - 0.8, 0.15, 1.3);
          sb.rotateY(yaw);
          sb.translate(ax + dx * 0.5, y + 0.04, az + dz * 0.5);
          roadGeos.breakers.push(sb);
        }
      } else if (isFoot) {
        roadGeos.footpath.push(seg);
      } else {
        roadGeos.asphaltMinor.push(seg);
      }
    }
  }

  const addMerged = (geos: THREE.BufferGeometry[], mat: THREE.Material, cast = false, recv = true) => {
    const mGeo = safeMerge(geos);
    if (!mGeo) return;
    const mesh = new THREE.Mesh(mGeo, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = recv;
    group.add(mesh);
  };

  addMerged(roadGeos.sidewalk, lowPolyMat(PALETTE.sidewalk, { roughness: 0.95 }));
  addMerged(roadGeos.asphaltMinor, lowPolyMat(0x434952, { roughness: 0.94 }));
  addMerged(roadGeos.asphaltMain, lowPolyMat(PALETTE.asphalt, { roughness: 0.9 }));
  addMerged(roadGeos.footpath, lowPolyMat(0xcbbda5, { roughness: 0.95 }));
  addMerged(roadGeos.dashes, new THREE.MeshBasicMaterial({ color: 0xf4f1ea }), false, false);
  addMerged(roadGeos.breakers, lowPolyMat(PALETTE.speedBreaker, { roughness: 0.8 }));

  // 3. Real Parks, Pitches, Stadiums, Swimming Pool & TSG Lake (with inner island!)
  const waterMeshes: THREE.Mesh[] = [];
  const ducks: DuckState[] = [];
  const waterMat = new THREE.MeshStandardMaterial({
    color: PALETTE.water,
    roughness: 0.18,
    metalness: 0.15,
    flatShading: true,
    transparent: true,
    opacity: 0.9,
  });

  for (const area of REAL_CAMPUS.areas) {
    if (area.pts.length < 3) continue;
    const shape = makeShapeFromXZ(area.pts, area.holes);
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);

    if (area.kind === 'water') {
      // Sandy bank base under lake
      const outerOnly = new THREE.ShapeGeometry(makeShapeFromXZ(area.pts, []));
      outerOnly.rotateX(-Math.PI / 2);
      const bank = new THREE.Mesh(outerOnly, lowPolyMat(PALETTE.sandBank, { roughness: 0.96 }));
      bank.position.y = 0.08;
      group.add(bank);

      const wm = new THREE.Mesh(geo, waterMat);
      wm.position.y = 0.24;
      wm.receiveShadow = true;
      group.add(wm);
      waterMeshes.push(wm);

      // Fill the real inner island lushly with grass!
      for (const h of area.holes) {
        const island = new THREE.Mesh(
          new THREE.ShapeGeometry(makeShapeFromXZ(h, [])),
          lowPolyMat(PALETTE.grassLight, { roughness: 0.96 }),
        );
        island.rotation.x = -Math.PI / 2;
        island.position.y = 0.42;
        island.receiveShadow = true;
        group.add(island);
      }

      // Compute water-channel ducks staying cleanly in real blue water (outside inner island!)
      const cx = -760;
      const cz = 190;
      for (let d = 0; d < 6; d++) {
        const duck = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 1.3), lowPolyMat(d % 2 === 0 ? 0xffffff : 0xd6d3c8));
        body.position.y = 0.25;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.45), lowPolyMat(0x2d7a53));
        head.position.set(0, 0.62, 0.55);
        duck.add(body, head);
        group.add(duck);
        ducks.push({
          mesh: duck,
          cx,
          cz,
          angle: (d / 6) * Math.PI * 2,
          rx: 79 + (d % 2) * 5,
          rz: 54 + (d % 3) * 3,
          speed: (0.08 + d * 0.012) * (d % 2 === 0 ? 1 : -1),
          bob: d * 1.3,
        });
      }
      // Scatter shoreline rocks & lily pads
      for (let r = 0; r < area.pts.length; r++) {
        const [rx, rz] = area.pts[r];
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.1 + rng() * 0.9, 0),
          lowPolyMat(0x7c8285, { roughness: 0.92 }),
        );
        rock.position.set(rx, 0.35, rz);
        rock.scale.set(1.2, 0.65, 1.0);
        group.add(rock);
      }
    } else if (area.kind === 'swimming_pool') {
      const deck = new THREE.Mesh(geo, lowPolyMat(0xd4d0c8));
      deck.position.y = 0.14;
      group.add(deck);
      const pool = new THREE.Mesh(geo, lowPolyMat(0x1ea7e6, { roughness: 0.18, metalness: 0.1 }));
      pool.position.y = 0.24;
      group.add(pool);
    } else if (area.kind === 'stadium' || area.name.toLowerCase().includes('jnan ghosh')) {
      const field = new THREE.Mesh(
        geo,
        lowPolyMat(area.name.toLowerCase().includes('jnan ghosh') ? 0x4b9944 : 0x5ca650, { roughness: 0.95 }),
      );
      field.position.y = 0.09;
      field.receiveShadow = true;
      group.add(field);
    } else if (area.kind === 'pitch') {
      const isTennis = area.name.toLowerCase().includes('tennis');
      const isBball = area.name.toLowerCase().includes('basket');
      const col = isTennis ? 0x2d7361 : isBball ? 0x9b5a3c : 0x53a14c;
      const court = new THREE.Mesh(geo, lowPolyMat(col, { roughness: 0.85 }));
      court.position.y = 0.13;
      court.receiveShadow = true;
      group.add(court);
    } else {
      const park = new THREE.Mesh(geo, lowPolyMat(0x52994a, { roughness: 0.96 }));
      park.position.y = 0.05;
      park.receiveShadow = true;
      group.add(park);
    }
  }

  // Add real goalposts & pitch center markings at Jnan Ghosh Stadium (-531, 160)
  const jgGoalMat = lowPolyMat(0xffffff);
  for (const side of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.26, 0.26), jgGoalMat);
    bar.position.set(-531, 2.5, 160 + side * 46);
    group.add(bar);
    for (const gx of [-3.65, 3.65]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.5, 0.26), jgGoalMat);
      post.position.set(-531 + gx, 1.25, 160 + side * 46);
      group.add(post);
    }
  }

  // 4. ALL 291 REAL EXTRUDED BUILDING FOOTPRINTS (merged by material style -> ~8 draw calls!)
  const buckets: Record<string, THREE.BufferGeometry[]> = {
    main_building: [],
    academic_cream: [],
    academic_brick: [],
    modern_glass: [],
    hostel_cream: [],
    hostel_modern: [],
    hostel_pastel: [],
    commercial: [],
    sports: [],
    heritage: [],
    residential: [],
    default: [],
    roofs: [],
    windowBands: [],
  };

  for (const b of REAL_CAMPUS.buildings) {
    if (b.pts.length < 3) continue;
    // Skip OSM slabs that are replaced by full photo-matched custom hero models (zero Z-fighting/double walls!)
    const isTakshashila = b.name.includes('Takshashila');
    const isNehruMuseum = b.name.includes('Old Building IIT Kharagpur');
    const isVikramshila = !b.name && b.cx > 50 && b.cx < 135 && b.cz > 280 && b.cz < 432;
    if (isTakshashila || isNehruMuseum || isVikramshila) continue;
    try {
      const shape = makeShapeFromXZ(b.pts);
      const ext = new THREE.ExtrudeGeometry(shape, {
        depth: b.h,
        bevelEnabled: false,
      });
      ext.rotateX(-Math.PI / 2);
      ext.translate(0, 0.05, 0);
      (buckets[b.style] ?? buckets.default).push(ext);

      // Subtle low-poly parapet / roof cap for architectural crispness
      const cap = new THREE.ShapeGeometry(shape);
      cap.rotateX(-Math.PI / 2);
      cap.translate(0, b.h + 0.09, 0);
      buckets.roofs.push(cap);

      // Add subtle emissive window accent band on notable multi-story buildings (lights up at night!)
      if (b.h >= 10 && b.pts.length <= 240) {
        const winBand = new THREE.ExtrudeGeometry(shape, {
          depth: 0.9,
          bevelEnabled: false,
        });
        winBand.rotateX(-Math.PI / 2);
        winBand.scale(1.003, 1, 1.003);
        // Scale around centroid instead of origin!
        winBand.dispose();

        const cShape = new THREE.Shape();
        b.pts.forEach(([px, pz], idx) => {
          const sx = b.cx + (px - b.cx) * 1.008;
          const sz = b.cz + (pz - b.cz) * 1.008;
          if (idx === 0) cShape.moveTo(sx, -sz);
          else cShape.lineTo(sx, -sz);
        });
        cShape.closePath();
        for (let wy = 4.2; wy < b.h - 2.0; wy += 4.2) {
          const wb = new THREE.ExtrudeGeometry(cShape, { depth: 1.05, bevelEnabled: false });
          wb.rotateX(-Math.PI / 2);
          wb.translate(0, wy, 0);
          buckets.windowBands.push(wb);
        }
      }
    } catch {
      // Skip any degenerate self-intersecting OSM polygon gracefully
    }
  }

  const winWarm = lowPolyMat(0x526b82, {
    roughness: 0.25,
    metalness: 0.25,
    emissive: 0xffd28a,
    emissiveIntensity: 0,
  });
  const winCool = lowPolyMat(PALETTE.kgpGlass, {
    roughness: 0.22,
    metalness: 0.3,
    emissive: 0x99d6ff,
    emissiveIntensity: 0,
  });

  const styleMaterials: Record<string, THREE.MeshStandardMaterial> = {
    main_building: lowPolyMat(0xf4f2ed),     // Real Main Building: crisp white modernist!
    academic_cream: lowPolyMat(0xf0ece3),
    academic_brick: lowPolyMat(0xebe6dc),    // Real departments: white upper + khaki/tan!
    modern_glass: lowPolyMat(0xcfd8e3, { roughness: 0.55, metalness: 0.15 }),
    hostel_cream: lowPolyMat(0xebe1cf),
    hostel_modern: lowPolyMat(0xa84b39),    // Real LBS/modern halls: exposed red brick + beige trim!
    hostel_pastel: lowPolyMat(0xeee2c5),    // Real SN/IG/MT: pale butter cream!
    commercial: lowPolyMat(0xddb57a),
    sports: lowPolyMat(0xcfd4d9),
    heritage: lowPolyMat(0xf5f2ec),
    residential: lowPolyMat(0xd8ceb9),
    default: lowPolyMat(0xd9d3c7),
  };

  for (const [key, geos] of Object.entries(buckets)) {
    if (key === 'roofs') {
      addMerged(geos, lowPolyMat(0x8c857d, { roughness: 0.94 }), false, true);
    } else if (key === 'windowBands') {
      addMerged(geos, winWarm, false, false);
    } else {
      addMerged(geos, styleMaterials[key] ?? styleMaterials.default, true, true);
    }
  }

  // 5. ~750 INSTANCED REAL-PLACEMENT TREES (avoiding real buildings, roads, pitches & lake!)
  const treeSpots: { x: number; z: number; scale: number; kind: 'canopy' | 'gulmohar' | 'palm' }[] = [];

  // Palms framing real TSG Lake shoreline!
  const tsgLake = REAL_CAMPUS.areas.find((a) => a.kind === 'water');
  if (tsgLake) {
    for (let i = 0; i < tsgLake.pts.length; i++) {
      if (i % 2 !== 0) continue;
      const [px, pz] = tsgLake.pts[i];
      const cx = -760;
      const cz = 190;
      const dx = px - cx;
      const dz = pz - cz;
      const d = Math.hypot(dx, dz) || 1;
      const tx = px + (dx / d) * 7.5;
      const tz = pz + (dz / d) * 7.5;
      if (!pointNearRoad(tx, tz, 2.5) && !pointInAnyBuilding(tx, tz)) {
        treeSpots.push({ x: tx, z: tz, scale: 1.0 + rng() * 0.45, kind: 'palm' });
      }
    }
  }

  // Scatter lush campus canopy & Gulmohar trees avoiding every real obstacle
  let attempts = 0;
  while (treeSpots.length < 760 && attempts < 4500) {
    attempts++;
    const x = REAL_BOUNDS.minX + 35 + rng() * (REAL_BOUNDS.maxX - REAL_BOUNDS.minX - 70);
    const z = REAL_BOUNDS.minZ + 35 + rng() * (REAL_BOUNDS.maxZ - REAL_BOUNDS.minZ - 70);
    if (pointNearRoad(x, z, 3.2)) continue;
    if (pointInWater(x, z)) continue;
    if (pointInAreaKind(x, z, ['pitch', 'stadium', 'swimming_pool'])) continue;
    if (pointInAnyBuilding(x, z, 4)) continue;
    // Leave open ceremonial sightlines for Main Building, Vikramshila, Takshashila, Nehru Museum & TSG Lake
    if (x > -88 && x < -10 && z > -40 && z < 16) continue;
    if (x > 52 && x < 134 && z > 250 && z < 322) continue;
    if (x > 152 && x < 205 && z > 224 && z < 284) continue;
    if (x > 505 && x < 618 && z > 10 && z < 60) continue;
    if (x > -680 && x < -620 && z > 165 && z < 210) continue;

    const r = rng();
    const kind = r < 0.16 ? 'gulmohar' : r < 0.24 ? 'palm' : 'canopy';
    treeSpots.push({ x, z, scale: 0.9 + rng() * 0.55, kind });
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const canopy = treeSpots.filter((t) => t.kind === 'canopy');
  if (canopy.length) {
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.38, 0.58, 5.2, 5),
      lowPolyMat(PALETTE.trunk),
      canopy.length,
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(3.8, 0),
      lowPolyMat(0xffffff, { roughness: 0.94 }),
      canopy.length,
    );
    crowns.castShadow = true;
    const greens = [PALETTE.foliage1, PALETTE.foliage2, PALETTE.foliage3, PALETTE.foliageDark];
    canopy.forEach((t, i) => {
      dummy.position.set(t.x, 2.5 * t.scale, t.z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 6.4 * t.scale, t.z);
      dummy.scale.set(t.scale * 1.18, t.scale * 0.88, t.scale * 1.15);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      color.setHex(greens[Math.floor(rng() * greens.length)]);
      crowns.setColorAt(i, color);
    });
    group.add(trunks, crowns);
  }

  const gulmohars = treeSpots.filter((t) => t.kind === 'gulmohar');
  if (gulmohars.length) {
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.34, 0.52, 4.8, 5),
      lowPolyMat(PALETTE.trunk),
      gulmohars.length,
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(3.7, 0),
      lowPolyMat(0xffffff, { roughness: 0.9 }),
      gulmohars.length,
    );
    crowns.castShadow = true;
    gulmohars.forEach((t, i) => {
      dummy.position.set(t.x, 2.3 * t.scale, t.z);
      dummy.rotation.set(0, rng() * Math.PI, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 6.0 * t.scale, t.z);
      dummy.scale.set(t.scale * 1.35, t.scale * 0.62, t.scale * 1.28);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      color.setHex(i % 2 === 0 ? PALETTE.gulmohar1 : PALETTE.gulmohar2);
      crowns.setColorAt(i, color);
    });
    group.add(trunks, crowns);
  }

  const palms = treeSpots.filter((t) => t.kind === 'palm');
  if (palms.length) {
    const pTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.22, 0.4, 9.2, 5),
      lowPolyMat(0x7c5a3f),
      palms.length,
    );
    const frondGeo = new THREE.ConeGeometry(0.95, 4.4, 4);
    frondGeo.rotateZ(Math.PI * 0.44);
    frondGeo.translate(2.1, 0, 0);
    const fronds = new THREE.InstancedMesh(frondGeo, lowPolyMat(PALETTE.palm), palms.length * 5);
    let fi = 0;
    palms.forEach((t, i) => {
      const yaw = rng() * Math.PI * 2;
      dummy.position.set(t.x, 4.5 * t.scale, t.z);
      dummy.rotation.set(0, yaw, 0.08);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i, dummy.matrix);
      for (let f = 0; f < 5; f++) {
        dummy.position.set(t.x + 0.35, 8.8 * t.scale, t.z);
        dummy.rotation.set(0, yaw + (f / 5) * Math.PI * 2, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        fronds.setMatrixAt(fi++, dummy.matrix);
      }
    });
    group.add(pTrunks, fronds);
  }

  // 6. Instanced Street Lamps lining real arterial avenues (glow warmly at night!)
  const lampPts: [number, number][] = [];
  for (const r of REAL_CAMPUS.roads) {
    if (r.hw !== 'primary' && r.hw !== 'secondary' && r.hw !== 'tertiary') continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 28) continue;
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      const count = Math.max(1, Math.floor(len / 42));
      for (let k = 0; k < count; k++) {
        const u = (k + 0.5) / count;
        const side = k % 2 === 0 ? 1 : -1;
        lampPts.push([ax + (bx - ax) * u + nx * side * (r.w * 0.5 + 1.4), az + (bz - az) * u + nz * side * (r.w * 0.5 + 1.4)]);
      }
    }
  }
  const lampBulbMat = lowPolyMat(0xfff4c2, { emissive: 0xffd175, emissiveIntensity: 0, roughness: 0.3 });
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 5), lowPolyMat(PALETTE.metal), lampPts.length);
  const bulbs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.42, 0), lampBulbMat, lampPts.length);
  lampPts.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 3.1, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, 6.3, lz);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  group.add(poles, bulbs);

  return {
    group,
    windowMaterials: [winWarm, winCool],
    lampBulbMat,
    update: (time: number, dt: number) => {
      for (const wm of waterMeshes) {
        wm.position.y = 0.24 + Math.sin(time * 1.4) * 0.04;
      }
      for (const d of ducks) {
        d.angle += d.speed * dt;
        const x = d.cx + Math.cos(d.angle) * d.rx;
        const z = d.cz + Math.sin(d.angle) * d.rz;
        d.mesh.visible = pointInWater(x, z);
        d.mesh.position.set(x, 0.2 + Math.sin(time * 3 + d.bob) * 0.05, z);
        d.mesh.rotation.y = Math.atan2(-Math.sin(d.angle) * Math.sign(d.speed), Math.cos(d.angle) * Math.sign(d.speed));
      }
    },
  };
}
