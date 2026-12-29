import { clamp } from '../utils';
import { pointInPoly, pointInWater, REAL_BOUNDS, REAL_CAMPUS } from '../data/campusData';

/**
 * Lightweight real-campus collision solver directly against real OSM building polygons
 * (with fast bbox rejection) and the real TSG Lake water multipolygon (allowing island!).
 */
export class RealCampusCollision {
  private bldgBoxes: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    cx: number;
    cz: number;
    pts: [number, number][];
  }[] = [];

  constructor() {
    for (const b of REAL_CAMPUS.buildings) {
      if (b.pts.length < 3) continue;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [x, z] of b.pts) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      this.bldgBoxes.push({ minX, maxX, minZ, maxZ, cx: b.cx, cz: b.cz, pts: b.pts });
    }
  }

  resolve(pos: { x: number; z: number }, prevX: number, prevZ: number, radius = 0.8): void {
    // Clamp inside campus bounds
    pos.x = clamp(pos.x, REAL_BOUNDS.minX + 12, REAL_BOUNDS.maxX - 12);
    pos.z = clamp(pos.z, REAL_BOUNDS.minZ + 12, REAL_BOUNDS.maxZ - 12);

    // Keep player out of real extruded building polygons
    for (const b of this.bldgBoxes) {
      if (
        pos.x < b.minX - radius ||
        pos.x > b.maxX + radius ||
        pos.z < b.minZ - radius ||
        pos.z > b.maxZ + radius
      ) {
        continue;
      }
      if (pointInPoly(pos.x, pos.z, b.pts)) {
        // Revert to previous clear position (sliding per axis if possible)
        if (!pointInPoly(prevX, pos.z, b.pts)) {
          pos.x = prevX;
        } else if (!pointInPoly(pos.x, prevZ, b.pts)) {
          pos.z = prevZ;
        } else {
          pos.x = prevX;
          pos.z = prevZ;
        }
        return;
      }
    }

    // Keep player gently on shore outside TSG Lake water
    if (pointInWater(pos.x, pos.z)) {
      if (!pointInWater(prevX, pos.z)) pos.x = prevX;
      else if (!pointInWater(pos.x, prevZ)) pos.z = prevZ;
      else {
        pos.x = prevX;
        pos.z = prevZ;
      }
    }
  }
}
