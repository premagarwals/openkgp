export type TimeOfDayId = 'morning' | 'afternoon' | 'golden' | 'night';

export type QualityId = 'low' | 'balanced' | 'crisp';

export interface BoxCollider {
  kind: 'box';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  label?: string;
}

export interface CircleCollider {
  kind: 'circle';
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface EllipseZone {
  x: number;
  z: number;
  rx: number;
  rz: number;
  name: string;
}

export type Collider = BoxCollider | CircleCollider;

export type LandmarkCategory =
  | 'Academic'
  | 'Hostel'
  | 'Gate'
  | 'Lake'
  | 'Sports'
  | 'Market'
  | 'Heritage'
  | 'Facility';

export interface LandmarkDef {
  id: string;
  name: string;
  shortName: string;
  category: LandmarkCategory;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
  color: string;
  radius: number;
  labelHeight: number;
}

export interface RoadPolyline {
  name: string;
  points: [number, number][];
  width: number;
  closed: boolean;
  hasMedian?: boolean;
  hasSidewalk?: boolean;
  hasSpeedBreakers?: boolean;
  isPrimary?: boolean;
}

export interface TimePreset {
  id: TimeOfDayId;
  label: string;
  icon: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  sunElevation: number; // degrees
  sunAzimuth: number;   // degrees
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientIntensity: number;
  lampEmissive: number;
  windowEmissive: number;
  starsOpacity: number;
  exposure: number;
}
