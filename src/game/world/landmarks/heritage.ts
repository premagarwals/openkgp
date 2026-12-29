import * as THREE from 'three';
import { addSign, LandmarkMaterials } from './shared';

/** Nehru Museum (Hijli Shaheed Bhavan), Alumni Clock Tower & Puri Gate. */
export function buildHeritageLandmarks(m: LandmarkMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'landmarks_heritage';

  // --- Nehru Museum / Hijli Shaheed Bhavan (exact OSM footprint x:500..623, z:-61..21) ---
  const nm = new THREE.Group();
  nm.position.set(561, 0, -20);
  const nmWing = new THREE.Mesh(new THREE.BoxGeometry(106, 13.5, 42), m.whiteHeritage);
  nmWing.position.set(0, 6.75, -6);
  nmWing.castShadow = true;
  nmWing.receiveShadow = true;
  nm.add(nmWing);

  const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(46, 6.2, 4), m.redTile);
  wingRoof.rotation.y = Math.PI / 4;
  wingRoof.scale.set(1.62, 1, 0.56);
  wingRoof.position.set(0, 16.5, -6);
  nm.add(wingRoof);

  for (const wx of [-42, -32, -22, 22, 32, 42]) {
    for (const wy of [4.2, 9.8]) {
      const ww = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 0.4), m.darkWindow);
      ww.position.set(wx, wy, 15.1);
      nm.add(ww);
    }
  }

  const nmCenter = new THREE.Mesh(new THREE.BoxGeometry(28, 15.2, 18), m.whiteHeritage);
  nmCenter.position.set(0, 7.6, 20);
  nmCenter.castShadow = true;
  const gableRoof = new THREE.Mesh(new THREE.ConeGeometry(18, 6.4, 4), m.redTile);
  gableRoof.rotation.y = Math.PI / 4;
  gableRoof.scale.set(1.22, 1, 0.85);
  gableRoof.position.set(0, 18.4, 20);
  const archVoid = new THREE.Mesh(new THREE.BoxGeometry(12.5, 6.6, 2.2), m.darkWindow);
  archVoid.position.set(0, 3.3, 28.4);
  const statuePed = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, 1.2), m.slate);
  statuePed.position.set(0, 1.15, 29.4);
  const statueBust = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 1.0), m.whiteHeritage);
  statueBust.position.set(0, 2.9, 29.4);
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(19, 2.0, 2.6), m.jaaliSand);
  balcony.position.set(0, 10.0, 29.8);
  nm.add(nmCenter, gableRoof, archVoid, statuePed, statueBust, balcony);

  for (const wx of [-6.0, 0, 6.0]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.0, 0.45), m.darkWindow);
    win.position.set(wx, 13.0, 29.1);
    nm.add(win);
  }
  addSign(nm, m.slate, 'NEHRU MUSEUM OF SCIENCE AND TECHNOLOGY', 0, 7.8, 29.3, 24, 1.85, 0, '#f2ede4', '#6b3a24');

  const hTower = new THREE.Mesh(new THREE.BoxGeometry(8.5, 36, 8.5), m.whiteHeritage);
  hTower.position.set(0, 18, -14);
  hTower.castShadow = true;
  const hTowerRoof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 4.2, 4), m.redTile);
  hTowerRoof.rotation.y = Math.PI / 4;
  hTowerRoof.position.set(0, 38.0, -14);
  nm.add(hTower, hTowerRoof);
  group.add(nm);

  // --- Alumni Clock Tower (-288.9, 267.2) ---
  const ct = new THREE.Group();
  ct.position.set(-288.9, 0, 267.2);
  const ctPlinth = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.8, 1.8, 8), m.brick);
  ctPlinth.position.y = 0.9;
  const ctShaft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 24, 4.2), m.cream);
  ctShaft.position.y = 13.8;
  ctShaft.castShadow = true;
  ct.add(ctPlinth, ctShaft);
  for (const [cx, cz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.6, 24.4, 0.6), m.brick);
    rib.position.set(cx, 13.8, cz);
    ct.add(rib);
  }
  const ctHead = new THREE.Mesh(new THREE.BoxGeometry(5.8, 5.4, 5.8), m.slate);
  ctHead.position.y = 26.8;
  ct.add(ctHead);

  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 256;
  clockCanvas.height = 256;
  const cctx = clockCanvas.getContext('2d')!;
  cctx.fillStyle = '#fff9e6';
  cctx.beginPath();
  cctx.arc(128, 128, 120, 0, Math.PI * 2);
  cctx.fill();
  cctx.strokeStyle = '#1e293b';
  cctx.lineWidth = 14;
  cctx.stroke();
  for (let h = 0; h < 12; h++) {
    cctx.save();
    cctx.translate(128, 128);
    cctx.rotate((h / 12) * Math.PI * 2);
    cctx.fillStyle = '#1e293b';
    cctx.fillRect(-4, -104, 8, h % 3 === 0 ? 22 : 12);
    cctx.restore();
  }
  cctx.strokeStyle = '#0f172a';
  cctx.lineCap = 'round';
  cctx.lineWidth = 10;
  cctx.beginPath();
  cctx.moveTo(128, 128);
  cctx.lineTo(84, 96);
  cctx.stroke();
  cctx.lineWidth = 7;
  cctx.beginPath();
  cctx.moveTo(128, 128);
  cctx.lineTo(176, 82);
  cctx.stroke();
  const clockTex = new THREE.CanvasTexture(clockCanvas);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  const dialMat = new THREE.MeshBasicMaterial({ map: clockTex });
  for (const rot of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 4.1), dialMat);
    const holder = new THREE.Group();
    holder.rotation.y = rot;
    dial.position.set(0, 26.8, 2.98);
    holder.add(dial);
    ct.add(holder);
  }
  const ctCap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4.2, 4), m.brick);
  ctCap.rotation.y = Math.PI / 4;
  ctCap.position.y = 31.6;
  ct.add(ctCap);
  group.add(ct);

  // --- Puri Gate (4.0, -312.4) ---
  const pg = new THREE.Group();
  pg.position.set(4.0, 0, -312.4);
  for (const px of [-14, 14]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 12.5, 5.2), m.cream);
    pillar.position.set(px, 6.25, 0);
    pillar.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.0, 6.0), m.brick);
    cap.position.set(px, 12.8, 0);
    pg.add(pillar, cap);
  }
  const pgBeam = new THREE.Mesh(new THREE.BoxGeometry(34, 2.6, 4.2), m.cream);
  pgBeam.position.set(0, 11.2, 0);
  pg.add(pgBeam);
  addSign(pg, m.slate, 'PURI GATE', 0, 11.2, 2.35, 18, 2.4, 0, '#1e293b', '#fde68a', 'IIT KHARAGPUR');
  addSign(pg, m.slate, 'PURI GATE', 0, 11.2, -2.35, 18, 2.4, Math.PI, '#1e293b', '#fde68a', 'IIT KHARAGPUR');
  group.add(pg);

  return group;
}
