import * as THREE from 'three';
import { lowPolyMat } from '../../utils';
import { addSign, LandmarkMaterials } from './shared';

/** Vikramshila / Kalidas Auditorium Complex & Takshashila Complex. */
export function buildAcademicLandmarks(m: LandmarkMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'landmarks_academic';

  // --- Vikramshila Complex (exact OSM footprint x:51..133, z:281..430) ---
  const vik = new THREE.Group();
  vik.position.set(92, 0, 355);
  const vCream = lowPolyMat(0xe8e2d0);

  const vMain = new THREE.Mesh(new THREE.BoxGeometry(72, 12.5, 92), vCream);
  vMain.position.set(0, 6.25, 16);
  vMain.castShadow = true;
  vMain.receiveShadow = true;
  const vFront = new THREE.Mesh(new THREE.BoxGeometry(64, 10.5, 18), vCream);
  vFront.position.set(0, 5.25, -36);
  vFront.castShadow = true;
  vik.add(vMain, vFront);

  const vTower = new THREE.Mesh(new THREE.BoxGeometry(16, 26, 18), m.pureWhite);
  vTower.position.set(-28, 13, -30);
  vTower.castShadow = true;
  vik.add(vTower);
  for (const wy of [8, 15, 22]) {
    const vw = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.6, 0.5), m.darkWindow);
    vw.position.set(-28, wy, -39.1);
    vik.add(vw);
  }

  const vPlaza = new THREE.Mesh(new THREE.BoxGeometry(62, 0.24, 24), m.maroonSteps);
  vPlaza.position.set(0, 0.12, -57);
  vPlaza.receiveShadow = true;
  const vDoor = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 0.8), m.darkWindow);
  vDoor.position.set(0, 3.0, -45.1);
  vik.add(vPlaza, vDoor);
  for (let st = 0; st < 4; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(58, 0.45, 3.6), m.maroonSteps);
    step.position.set(0, 1.35 - st * 0.35, -47 - st * 2.8);
    vik.add(step);
  }

  const globeMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
  for (const rowX of [-14, -6, 6, 14]) {
    for (const colZ of [-52, -62]) {
      const pShaft = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.0, 1.2), m.cream);
      pShaft.position.set(rowX, 2.5, colZ);
      const pBand = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.9, 1.32), m.peach);
      pBand.position.set(rowX, 4.6, colZ);
      const globe = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), globeMat);
      globe.position.set(rowX, 5.85, colZ);
      vik.add(pShaft, pBand, globe);
    }
  }
  addSign(vik, m.slate, 'VIKRAMSHILA · KALIDAS AUDI', 0, 8.8, -45.2, 26, 2.3, Math.PI, '#e8e2d0', '#3a2c24');
  group.add(vik);

  // --- Takshashila Complex (exact OSM footprint x:175..266, z:214..294) ---
  const tak = new THREE.Group();
  tak.position.set(221, 0, 254);

  const takBody = new THREE.Mesh(new THREE.BoxGeometry(58, 14.5, 68), m.pureWhite);
  takBody.position.set(10, 7.25, 0);
  takBody.castShadow = true;
  takBody.receiveShadow = true;
  tak.add(takBody);
  for (const wy of [4.8, 9.8]) {
    const wb = new THREE.Mesh(new THREE.BoxGeometry(59, 1.6, 69), m.darkWindow);
    wb.position.set(10, wy, 0);
    tak.add(wb);
  }

  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        -1.6, 0, 34, -1.6, 0, 4.5, -1.6, 23, 4.5,
         1.6, 0, 34,  1.6, 23, 4.5, 1.6, 0, 4.5,
        -1.6, 0, 34, -1.6, 23, 4.5, 1.6, 23, 4.5,
        -1.6, 0, 34,  1.6, 23, 4.5, 1.6, 0, 34,
      ]),
      3,
    ),
  );
  sailGeo.computeVertexNormals();
  const sailL = new THREE.Mesh(sailGeo, m.pureWhite);
  sailL.position.set(-22, 0, 0);
  sailL.castShadow = true;
  const sailR = new THREE.Mesh(sailGeo, m.pureWhite);
  sailR.scale.set(1, 1, -1);
  sailR.position.set(-22, 0, 0);
  sailR.castShadow = true;
  tak.add(sailL, sailR);

  const oculus = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.6, 14), m.darkWindow);
  oculus.rotation.z = Math.PI / 2;
  oculus.position.set(-22, 15.2, -10.5);
  tak.add(oculus);

  for (let s = 0; s < 7; s++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 0.7), m.peach);
    rung.position.set(-22, 5.2 + s * 2.5, 24 - s * 2.6);
    tak.add(rung);
  }

  const takBay = new THREE.Mesh(new THREE.BoxGeometry(4.8, 7.6, 9.6), m.peach);
  takBay.position.set(-22.8, 8.8, 0);
  const takWin1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.6, 7.8), m.darkWindow);
  takWin1.position.set(-25.1, 8.8, 0);
  const takWin2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.0, 7.8), m.darkWindow);
  takWin2.position.set(-23.2, 16.0, 0);
  const takDoor = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.8, 7.6), m.darkWindow);
  takDoor.position.set(-23.2, 1.9, 0);
  tak.add(takBay, takWin1, takWin2, takDoor);
  addSign(tak, m.slate, 'TAKSHASHILA', -25.4, 4.4, 0, 12, 1.8, -Math.PI / 2, '#c99c7c', '#1f2937');
  group.add(tak);

  return group;
}
