import * as THREE from 'three';
import { lowPolyMat } from '../../utils';
import { addSign, LandmarkMaterials } from './shared';

/** Hangout stalls (Tikka, Tech Market, Heritage/CCD, Billoo's) & Tata Sports floodlights. */
export function buildHangoutLandmarks(m: LandmarkMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'landmarks_hangouts';

  // Tata Sports Complex floodlight masts
  const floodGlow = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  for (const [fx, fz] of [[-236, 272], [-4, 272], [-236, 548], [-4, 548]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 36, 6), m.slate);
    mast.position.set(fx, 18, fz);
    const head = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 1.2), floodGlow);
    head.position.set(fx, 36.2, fz);
    group.add(mast, head);
  }

  const addStallCluster = (x: number, z: number, title: string, colors: number[]) => {
    const sc = new THREE.Group();
    sc.position.set(x, 0, z);
    colors.forEach((col, i) => {
      const sx = (i - (colors.length - 1) / 2) * 7.8;
      const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.8, 5.4), m.ochre);
      body.position.set(sx, 1.9, 0);
      body.castShadow = true;
      const awning = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.28, 2.6), lowPolyMat(col));
      awning.position.set(sx, 3.1, 3.6);
      awning.rotation.x = 0.28;
      sc.add(body, awning);
    });
    addSign(sc, m.slate, title, 0, 5.2, 0, 14, 2.0, 0, '#7c2d12', '#fde68a');
    group.add(sc);
  };

  addStallCluster(-265.6, 313.5, 'TIKKA', [0xd94848, 0xf59e0b, 0x2563eb]);
  addStallCluster(-1000.6, 545.5, 'TECH MARKET', [0x16a34a, 0xd94848, 0xf59e0b, 0x2563eb, 0xea580c]);
  addStallCluster(-366.0, 29.3, 'HERITAGE · CCD', [0x92400e, 0x16a34a]);
  addStallCluster(-416.6, -155.8, "BILLOO'S", [0xf59e0b, 0xd94848]);

  return group;
}
