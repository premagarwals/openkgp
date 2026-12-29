import rawCampus from '../../data/kgpCampus.json';
import { LandmarkCategory, LandmarkDef } from '../types';

export interface OsmBuilding {
  name: string;
  style:
    | 'main_building'
    | 'academic_cream'
    | 'academic_brick'
    | 'modern_glass'
    | 'hostel_cream'
    | 'hostel_modern'
    | 'hostel_pastel'
    | 'commercial'
    | 'sports'
    | 'heritage'
    | 'residential'
    | 'default';
  h: number;
  pts: [number, number][];
  cx: number;
  cz: number;
}

export interface OsmRoad {
  name: string;
  hw: string;
  w: number;
  pts: [number, number][];
}

export interface OsmArea {
  kind: string;
  name: string;
  pts: [number, number][];
  holes: [number, number][][];
}

export interface OsmPoi {
  name: string;
  x: number;
  z: number;
  amenity: string;
  tourism: string;
}

export interface KgpCampusDataset {
  origin: { lat: number; lon: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  buildings: OsmBuilding[];
  roads: OsmRoad[];
  areas: OsmArea[];
  pois: OsmPoi[];
}

export const REAL_CAMPUS: KgpCampusDataset = rawCampus as unknown as KgpCampusDataset;

export const REAL_BOUNDS = REAL_CAMPUS.bounds;

/** Fast point-in-polygon raycast test in XZ plane. */
export function pointInPoly(x: number, z: number, pts: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointNearRoad(x: number, z: number, margin = 2.0): boolean {
  for (const r of REAL_CAMPUS.roads) {
    const half = r.w * 0.5 + margin;
    const hSq = half * half;
    const pts = r.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const az = pts[i][1];
      const bx = pts[i + 1][0];
      const bz = pts[i + 1][1];
      const vx = bx - ax;
      const vz = bz - az;
      const lenSq = vx * vx + vz * vz;
      const t = lenSq > 1e-5 ? Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lenSq)) : 0;
      const dx = x - (ax + vx * t);
      const dz = z - (az + vz * t);
      if (dx * dx + dz * dz < hSq) return true;
    }
  }
  return false;
}

export function pointInAnyBuilding(x: number, z: number, pad = 0): boolean {
  for (const b of REAL_CAMPUS.buildings) {
    // Quick bbox check first
    if (Math.abs(x - b.cx) > 150 + pad || Math.abs(z - b.cz) > 150 + pad) continue;
    if (pointInPoly(x, z, b.pts)) return true;
  }
  return false;
}

export function pointInWater(x: number, z: number): boolean {
  for (const a of REAL_CAMPUS.areas) {
    if (a.kind !== 'water') continue;
    if (!pointInPoly(x, z, a.pts)) continue;
    // Allow walking on the real island inside TSG Lake!
    const onIsland = a.holes.some((h) => pointInPoly(x, z, h));
    if (!onIsland) return true;
  }
  return false;
}

export function pointInAreaKind(x: number, z: number, kinds: string[]): boolean {
  for (const a of REAL_CAMPUS.areas) {
    if (!kinds.includes(a.kind)) continue;
    if (pointInPoly(x, z, a.pts)) return true;
  }
  return false;
}

/** Real IIT Kharagpur named landmarks mapped at exact 1:1 GPS coordinates (centered on Main Bldg area). */
export const REAL_LANDMARKS: LandmarkDef[] = [
  {
    id: 'main-building',
    name: 'Main Building & Tower',
    shortName: 'Main Building',
    category: 'Academic',
    x: -10,
    z: -16,
    spawnX: -84,
    spawnZ: -16,
    spawnYaw: Math.PI / 2, // Classic postcard view across Bidhan Chowk oval!
    color: '#f59e0b',
    radius: 130,
    labelHeight: 52,
  },
  {
    id: 'puri-gate',
    name: 'Puri Gate (Main Entrance)',
    shortName: 'Puri Gate',
    category: 'Gate',
    x: 4.0,
    z: -312.4,
    spawnX: 4,
    spawnZ: -268,
    spawnYaw: Math.PI, // Facing North toward Puri Gate
    color: '#ef4444',
    radius: 60,
    labelHeight: 18,
  },
  {
    id: 'central-library',
    name: 'Central Library',
    shortName: 'Central Library',
    category: 'Academic',
    x: -55.3,
    z: -96.5,
    spawnX: -55,
    spawnZ: -45,
    spawnYaw: Math.PI,
    color: '#fbbf24',
    radius: 65,
    labelHeight: 22,
  },
  {
    id: 'clock-tower',
    name: 'Alumni Clock Tower',
    shortName: 'Clock Tower',
    category: 'Heritage',
    x: -288.9,
    z: 267.2,
    spawnX: -289,
    spawnZ: 222,
    spawnYaw: 0, // Facing South toward Clock Tower & Tikka!
    color: '#f472b6',
    radius: 55,
    labelHeight: 32,
  },
  {
    id: 'tikka',
    name: 'Tikka & New Tikka',
    shortName: 'Tikka',
    category: 'Market',
    x: -265.6,
    z: 313.5,
    spawnX: -242,
    spawnZ: 314,
    spawnYaw: -Math.PI / 2,
    color: '#fb923c',
    radius: 48,
    labelHeight: 14,
  },
  {
    id: 'vikramshila',
    name: 'Vikramshila & Kalidas Audi',
    shortName: 'Vikramshila',
    category: 'Academic',
    x: 92,
    z: 355,
    spawnX: 92,
    spawnZ: 256,
    spawnYaw: 0, // Facing South straight down the globe-lamp pillar promenade!
    color: '#f59e0b',
    radius: 95,
    labelHeight: 30,
  },
  {
    id: 'takshashila',
    name: 'Takshashila Complex',
    shortName: 'Takshashila',
    category: 'Academic',
    x: 221,
    z: 254,
    spawnX: 152,
    spawnZ: 254,
    spawnYaw: Math.PI / 2, // Facing East straight at the twin diagonal white sails!
    color: '#60a5fa',
    radius: 75,
    labelHeight: 28,
  },
  {
    id: 'kalidas',
    name: 'Kalidas / Gargi / Maitree Audi',
    shortName: 'Kalidas Audi',
    category: 'Academic',
    x: 91.6,
    z: 330.8,
    spawnX: 92,
    spawnZ: 278,
    spawnYaw: 0,
    color: '#eab308',
    radius: 65,
    labelHeight: 22,
  },
  {
    id: 'nalanda',
    name: 'Nalanda Classroom Complex',
    shortName: 'Nalanda',
    category: 'Academic',
    x: 701.1,
    z: 301.1,
    spawnX: 560,
    spawnZ: 295,
    spawnYaw: Math.PI / 2,
    color: '#60a5fa',
    radius: 130,
    labelHeight: 28,
  },
  {
    id: 'nehru-museum',
    name: 'Nehru Museum (Hijli Shaheed Bhavan)',
    shortName: 'Nehru Museum',
    category: 'Heritage',
    x: 561,
    z: -20,
    spawnX: 561,
    spawnZ: 46,
    spawnYaw: Math.PI, // Facing North straight at the arched porch & gable roof!
    color: '#f472b6',
    radius: 85,
    labelHeight: 34,
  },
  {
    id: 'hijli',
    name: 'Hijli Station Side',
    shortName: 'Hijli',
    category: 'Gate',
    x: 960.7,
    z: -22.2,
    spawnX: 918,
    spawnZ: -22,
    spawnYaw: Math.PI / 2,
    color: '#ef4444',
    radius: 80,
    labelHeight: 16,
  },
  {
    id: 'tata-sports',
    name: 'TATA Sports Complex',
    shortName: 'TATA Sports',
    category: 'Sports',
    x: -118.0,
    z: 410.0,
    spawnX: -118,
    spawnZ: 320,
    spawnYaw: 0,
    color: '#22c55e',
    radius: 140,
    labelHeight: 18,
  },
  {
    id: 'jnan-ghosh',
    name: 'Jnan Ghosh Stadium',
    shortName: 'Jnan Ghosh',
    category: 'Sports',
    x: -531.1,
    z: 159.9,
    spawnX: -468,
    spawnZ: 160,
    spawnYaw: -Math.PI / 2,
    color: '#22c55e',
    radius: 90,
    labelHeight: 18,
  },
  {
    id: 'tsg-lake',
    name: 'TSG Lake (Lakeside)',
    shortName: 'TSG Lake',
    category: 'Lake',
    x: -760.0,
    z: 190.0,
    spawnX: -642,
    spawnZ: 186,
    spawnYaw: -Math.PI / 2,
    color: '#38bdf8',
    radius: 105,
    labelHeight: 12,
  },
  {
    id: 'gymkhana',
    name: "Technology Students' Gymkhana",
    shortName: 'Gymkhana (TSG)',
    category: 'Sports',
    x: -764.7,
    z: 96.8,
    spawnX: -765,
    spawnZ: 54,
    spawnYaw: 0,
    color: '#10b981',
    radius: 65,
    labelHeight: 18,
  },
  {
    id: 'bc-roy',
    name: 'B.C. Roy Technology Hospital',
    shortName: 'BC Roy Hospital',
    category: 'Facility',
    x: -984.7,
    z: 314.3,
    spawnX: -940,
    spawnZ: 314,
    spawnYaw: -Math.PI / 2,
    color: '#f87171',
    radius: 65,
    labelHeight: 18,
  },
  {
    id: 'tech-market',
    name: 'Tech Market (TechM)',
    shortName: 'Tech Market',
    category: 'Market',
    x: -1000.6,
    z: 545.5,
    spawnX: -956,
    spawnZ: 546,
    spawnYaw: -Math.PI / 2,
    color: '#fb923c',
    radius: 75,
    labelHeight: 15,
  },
  {
    id: 'sn-ig',
    name: 'SN / IG Hall of Residence',
    shortName: 'SN / IG Hall',
    category: 'Hostel',
    x: -317.9,
    z: 191.9,
    spawnX: -272,
    spawnZ: 152,
    spawnYaw: -Math.PI / 2,
    color: '#c084fc',
    radius: 65,
    labelHeight: 20,
  },
  {
    id: 'mt-hall',
    name: 'Mother Teresa Hall',
    shortName: 'MT Hall',
    category: 'Hostel',
    x: -392.3,
    z: 206.3,
    spawnX: -392,
    spawnZ: 146,
    spawnYaw: 0,
    color: '#c084fc',
    radius: 55,
    labelHeight: 20,
  },
  {
    id: 'rp-hall',
    name: 'Rajendra Prasad (RP) Hall',
    shortName: 'RP Hall',
    category: 'Hostel',
    x: -190.3,
    z: -257.7,
    spawnX: -190,
    spawnZ: -188,
    spawnYaw: Math.PI,
    color: '#a78bfa',
    radius: 65,
    labelHeight: 20,
  },
  {
    id: 'rk-hall',
    name: 'Radhakrishnan (RK) Hall',
    shortName: 'RK Hall',
    category: 'Hostel',
    x: -376.1,
    z: -304.1,
    spawnX: -376,
    spawnZ: -215,
    spawnYaw: Math.PI,
    color: '#a78bfa',
    radius: 65,
    labelHeight: 20,
  },
  {
    id: 'ms-llr',
    name: 'MS & LLR Halls',
    shortName: 'MS / LLR Halls',
    category: 'Hostel',
    x: -612.0,
    z: -255.0,
    spawnX: -612,
    spawnZ: -182,
    spawnYaw: Math.PI,
    color: '#a78bfa',
    radius: 90,
    labelHeight: 20,
  },
  {
    id: 'mmm-hall',
    name: 'MMM Hall of Residence',
    shortName: 'MMM Hall',
    category: 'Hostel',
    x: -910.0,
    z: -230.0,
    spawnX: -820,
    spawnZ: -158,
    spawnYaw: -Math.PI * 0.75,
    color: '#a78bfa',
    radius: 95,
    labelHeight: 22,
  },
  {
    id: 'lbs-hall',
    name: 'LBS Hall of Residence',
    shortName: 'LBS Hall',
    category: 'Hostel',
    x: -1136.6,
    z: -194.3,
    spawnX: -1010,
    spawnZ: -155,
    spawnYaw: -Math.PI / 2,
    color: '#a78bfa',
    radius: 105,
    labelHeight: 24,
  },
  {
    id: 'patel-hall',
    name: 'Patel Hall (PAN Loop)',
    shortName: 'Patel Hall',
    category: 'Hostel',
    x: -1048.1,
    z: -74.0,
    spawnX: -960,
    spawnZ: -74,
    spawnYaw: -Math.PI / 2,
    color: '#a78bfa',
    radius: 75,
    labelHeight: 20,
  },
  {
    id: 'nehru-hall',
    name: 'Nehru Hall (PAN Loop)',
    shortName: 'Nehru Hall',
    category: 'Hostel',
    x: -1216.8,
    z: -37.6,
    spawnX: -1125,
    spawnZ: -38,
    spawnYaw: -Math.PI / 2,
    color: '#a78bfa',
    radius: 80,
    labelHeight: 20,
  },
  {
    id: 'hjb-hall',
    name: 'HJB Hall of Residence',
    shortName: 'HJB Hall',
    category: 'Hostel',
    x: -801.6,
    z: -9.2,
    spawnX: -725,
    spawnZ: -9,
    spawnYaw: -Math.PI / 2,
    color: '#a78bfa',
    radius: 65,
    labelHeight: 20,
  },
  {
    id: 'brh-hall',
    name: 'BRH Hall of Residence',
    shortName: 'BRH Hall',
    category: 'Hostel',
    x: -1507.3,
    z: 320.0,
    spawnX: -1415,
    spawnZ: 320,
    spawnYaw: -Math.PI / 2,
    color: '#a78bfa',
    radius: 85,
    labelHeight: 22,
  },
];

export const REAL_CATEGORY_COLORS: Record<LandmarkCategory, string> = {
  Academic: '#f59e0b',
  Hostel: '#a78bfa',
  Gate: '#ef4444',
  Lake: '#38bdf8',
  Sports: '#22c55e',
  Market: '#fb923c',
  Heritage: '#f472b6',
  Facility: '#f87171',
};

export function findNearestRealLandmark(x: number, z: number): LandmarkDef {
  let best = REAL_LANDMARKS[0];
  let bestScore = Infinity;
  for (const lm of REAL_LANDMARKS) {
    const dCenter = Math.hypot(x - lm.x, z - lm.z);
    const dSpawn = Math.hypot(x - lm.spawnX, z - lm.spawnZ);
    const d = Math.min(dCenter, dSpawn + 12);
    const score = dCenter <= lm.radius ? d / Math.max(40, lm.radius) : d / 40 + 1;
    if (score < bestScore) {
      bestScore = score;
      best = lm;
    }
  }
  return best;
}

/** Real connected pedestrian promenade routes along IIT KGP landmarks. */
export function getRealArterialPaths(): [number, number][][] {
  const out: [number, number][][] = [];
  for (const r of REAL_CAMPUS.roads) {
    if ((r.hw === 'primary' || r.hw === 'secondary' || r.hw === 'tertiary') && r.pts.length >= 2) {
      // Compute total length, keep meaningful stretches for vehicles/cyclists
      let len = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
      }
      if (len >= 55) out.push(r.pts);
    }
  }
  return out;
}

/** Real pedestrian paths (footways, residential roads near halls/academic core). */
export function getRealPedestrianPaths(): [number, number][][] {
  const out: [number, number][][] = [];
  for (const r of REAL_CAMPUS.roads) {
    if (r.pts.length < 2) continue;
    if (r.hw === 'primary' || r.hw === 'secondary' || r.hw === 'tertiary' || r.hw === 'residential' || r.hw === 'footway' || r.hw === 'path') {
      let len = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
      }
      if (len >= 40) out.push(r.pts);
    }
  }
  return out;
}
