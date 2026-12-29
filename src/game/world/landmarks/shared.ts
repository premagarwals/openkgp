import * as THREE from 'three';
import { PALETTE } from '../../constants';
import { lowPolyMat, makeTextTexture } from '../../utils';

export interface LandmarkMaterials {
  pureWhite: THREE.MeshStandardMaterial;
  cream: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  whiteHeritage: THREE.MeshStandardMaterial;
  ochre: THREE.MeshStandardMaterial;
  salmonPortico: THREE.MeshStandardMaterial;
  peach: THREE.MeshStandardMaterial;
  maroonSteps: THREE.MeshStandardMaterial;
  redTile: THREE.MeshStandardMaterial;
  jaaliSand: THREE.MeshStandardMaterial;
  darkWindow: THREE.MeshStandardMaterial;
  urnStone: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
}

export function createLandmarkMaterials(): LandmarkMaterials {
  return {
    pureWhite: lowPolyMat(0xf5f4f0),
    cream: lowPolyMat(PALETTE.kgpCream),
    brick: lowPolyMat(0xa84b39),
    concrete: lowPolyMat(PALETTE.kgpConcrete),
    slate: lowPolyMat(PALETTE.kgpSlate),
    whiteHeritage: lowPolyMat(PALETTE.kgpHeritageWhite),
    ochre: lowPolyMat(PALETTE.kgpOchre),
    salmonPortico: lowPolyMat(0xc98d73),
    peach: lowPolyMat(0xc99c7c),
    maroonSteps: lowPolyMat(0x6e2f32, { roughness: 0.92 }),
    redTile: lowPolyMat(0xa14431, { roughness: 0.92 }),
    jaaliSand: lowPolyMat(0xcbb394, { roughness: 0.9 }),
    darkWindow: lowPolyMat(0x3a322d, { roughness: 0.35 }),
    urnStone: lowPolyMat(0x5d3d2e, { roughness: 0.9 }),
    metal: lowPolyMat(PALETTE.metal, { metalness: 0.45, roughness: 0.5 }),
  };
}

export function addSign(
  parent: THREE.Object3D,
  slateMat: THREE.Material,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY = 0,
  bg = '#1e293b',
  fg = '#fde68a',
  subtext?: string,
): void {
  const tex = makeTextTexture(text, {
    width: Math.max(512, Math.round((w / Math.max(0.5, h)) * 112)),
    height: 112,
    bg,
    fg,
    border: '#f59e0b',
    fontSize: 42,
    subtext,
  });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.38),
    [slateMat, slateMat, slateMat, slateMat, new THREE.MeshBasicMaterial({ map: tex }), slateMat],
  );
  board.position.set(x, y, z);
  board.rotation.y = rotY;
  parent.add(board);
}
