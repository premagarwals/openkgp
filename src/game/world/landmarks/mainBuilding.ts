import * as THREE from 'three';
import { PALETTE } from '../../constants';
import { lowPolyMat } from '../../utils';
import { addSign, LandmarkMaterials } from './shared';

/**
 * IIT Kharagpur Main Building facade, stepped left Tower,
 * Bidhan Chowk oval lawn + urn statue, and flagpole.
 */
export function buildMainBuildingLandmark(m: LandmarkMaterials): {
  group: THREE.Group;
  update: (time: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'landmark_main_building';

  const mbFront = new THREE.Group();
  mbFront.position.set(-10, 0, -16);
  mbFront.rotation.y = 0.13; // Matches real OSM campus grid tilt (~7.5 deg)

  const mbBlock = new THREE.Mesh(new THREE.BoxGeometry(18, 22, 44), m.pureWhite);
  mbBlock.position.set(9, 11, 0);
  mbBlock.castShadow = true;
  mbBlock.receiveShadow = true;
  mbFront.add(mbBlock);

  const mbRecess = new THREE.Mesh(new THREE.BoxGeometry(1.0, 12.6, 27), m.darkWindow);
  mbRecess.position.set(-0.2, 13.0, 0);
  mbFront.add(mbRecess);

  for (let i = 0; i < 6; i++) {
    const fz = -11.5 + i * 4.6;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 13.0, 0.78), m.pureWhite);
    fin.position.set(-0.8, 13.0, fz);
    fin.castShadow = true;
    mbFront.add(fin);
  }

  for (const side of [-1, 1]) {
    for (let fy = 3.2; fy <= 16.5; fy += 4.3) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 2.4), m.darkWindow);
      w.position.set(-0.2, fy, side * 17.6);
      mbFront.add(w);
    }
  }

  const portico = new THREE.Mesh(new THREE.BoxGeometry(5.6, 6.8, 30), m.salmonPortico);
  portico.position.set(-2.6, 3.4, 0);
  portico.castShadow = true;
  mbFront.add(portico);
  for (const dz of [-9.5, -3.2, 3.2, 9.5]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.4, 3.8), m.darkWindow);
    door.position.set(-5.4, 2.2, dz);
    mbFront.add(door);
  }

  addSign(mbFront, m.slate, 'INDIAN INSTITUTE OF TECHNOLOGY', -0.35, 20.6, 0, 36, 2.2, -Math.PI / 2, '#f5f4f0', '#1f2937');
  addSign(mbFront, m.slate, 'Dedicated to the service of the Nation', -5.6, 5.6, 0, 22, 1.5, -Math.PI / 2, '#c98d73', '#2a1a14');

  // Asymmetric stepped stark-white Tower on the North (left) side
  const stepWing = new THREE.Mesh(new THREE.BoxGeometry(11, 31, 9), m.pureWhite);
  stepWing.position.set(12, 15.5, -22);
  stepWing.castShadow = true;
  mbFront.add(stepWing);
  for (const sy of [21, 24.8, 28.6]) {
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 5.8), m.darkWindow);
    slit.position.set(6.4, sy, -22);
    mbFront.add(slit);
  }
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(12.5, 44, 12.5), m.pureWhite);
  shaft.position.set(13, 22, -13);
  shaft.castShadow = true;
  const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.7, 14.5), lowPolyMat(0xc8b5a0));
  balcFloor.position.set(13, 44.2, -13);
  const balcVoid = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.0, 11.4), m.darkWindow);
  balcVoid.position.set(13, 46.0, -13);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.9, 15.2), lowPolyMat(0xc8b5a0));
  roofCap.position.set(13, 47.8, -13);
  mbFront.add(shaft, balcFloor, balcVoid, roofCap);
  group.add(mbFront);

  // Bidhan Chowk green oval lawn + carved urn monument
  const ovalLawn = new THREE.Group();
  ovalLawn.position.set(-39, 0.08, -16);
  const curb = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.8, 0.28, 24), m.pureWhite);
  curb.scale.set(0.85, 1, 1.15);
  curb.position.y = 0.14;
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(11.9, 11.9, 0.32, 24), lowPolyMat(PALETTE.lawnManicured));
  lawn.scale.set(0.85, 1, 1.15);
  lawn.position.y = 0.16;
  const urnBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 2.4), m.urnStone);
  urnBase.position.y = 0.65;
  const urnBody = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.85, 2.6, 8), m.urnStone);
  urnBody.position.y = 2.4;
  urnBody.castShadow = true;
  const urnNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.2, 1.1, 8), m.urnStone);
  urnNeck.position.y = 4.1;
  const bust = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.05, 0.8), lowPolyMat(0x2d2926));
  bust.position.y = 5.1;
  ovalLawn.add(curb, lawn, urnBase, urnBody, urnNeck, bust);
  group.add(ovalLawn);

  // Waving Indian Flagpole
  const flagGroup = new THREE.Group();
  flagGroup.position.set(-54, 0, 12);
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.0, 0.8, 8), m.concrete);
  fBase.position.y = 0.4;
  const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 18, 7), m.metal);
  fPole.position.y = 9.4;
  const flagPivot = new THREE.Group();
  flagPivot.position.set(0, 16.8, 0);
  const sBand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.82, 0.08), lowPolyMat(0xff9933));
  sBand.position.set(2.1, 0.82, 0);
  const wBand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.82, 0.08), lowPolyMat(0xffffff));
  wBand.position.set(2.1, 0, 0);
  const gBand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.82, 0.08), lowPolyMat(0x138808));
  gBand.position.set(2.1, -0.82, 0);
  const chakra = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10), lowPolyMat(0x000080));
  chakra.rotation.x = Math.PI / 2;
  chakra.position.set(2.1, 0, 0);
  flagPivot.add(sBand, wBand, gBand, chakra);
  flagGroup.add(fBase, fPole, flagPivot);
  group.add(flagGroup);

  return {
    group,
    update: (time: number) => {
      flagPivot.rotation.y = 0.18 + Math.sin(time * 3.0) * 0.18;
    },
  };
}
