import * as THREE from 'three';
import { buildAcademicLandmarks } from './academic';
import { buildHangoutLandmarks } from './hangouts';
import { buildHeritageLandmarks } from './heritage';
import { buildMainBuildingLandmark } from './mainBuilding';
import { createLandmarkMaterials } from './shared';

export interface HeroLandmarksHandle {
  group: THREE.Group;
  update: (time: number) => void;
}

/** Composes all custom photo-matched hero landmarks so collaborators can edit each module cleanly. */
export function buildHeroLandmarks(): HeroLandmarksHandle {
  const group = new THREE.Group();
  group.name = 'hero_landmarks';
  const materials = createLandmarkMaterials();

  const mainBldg = buildMainBuildingLandmark(materials);
  group.add(
    mainBldg.group,
    buildAcademicLandmarks(materials),
    buildHeritageLandmarks(materials),
    buildHangoutLandmarks(materials),
  );

  return {
    group,
    update: (time: number) => {
      mainBldg.update(time);
    },
  };
}
