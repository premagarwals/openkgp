import * as THREE from 'three';
import { TimePreset } from '../types';
import { createRng } from '../utils';

export interface SkyHandle {
  group: THREE.Group;
  applyPreset: (preset: TimePreset) => THREE.Vector3;
  update: (time: number, dt: number) => void;
}

interface BirdState {
  mesh: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radius: number;
  height: number;
  angle: number;
  speed: number;
  flapSpeed: number;
}

export function buildSky(): SkyHandle {
  const group = new THREE.Group();
  group.name = 'sky';
  const rng = createRng(2026);

  // Gradient shader sky dome
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#2f78c9') },
    uMidColor: { value: new THREE.Color('#7cbbe8') },
    uHorizonColor: { value: new THREE.Color('#d9ecf7') },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.24, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 20, 14), skyMat);
  group.add(dome);

  // Glowing Sun / Moon disc
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6, fog: false });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(18, 16), sunDiscMat);
  group.add(sunDisc);

  // Night stars (hidden during day)
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(0.18 + rng() * 0.82);
    const r = 2100;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2.3,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Drifting low-poly puffy clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    roughness: 0.95,
    metalness: 0,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const clouds: { mesh: THREE.Group; speed: number }[] = [];
  for (let c = 0; c < 18; c++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const r = 6 + rng() * 6;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), cloudMat);
      puff.position.set((p - puffs / 2) * 7.5 + rng() * 2, rng() * 2.5, (rng() - 0.5) * 4);
      puff.scale.set(1.3, 0.65 + rng() * 0.25, 1.0);
      cloud.add(puff);
    }
    cloud.position.set((rng() - 0.5) * 2600, 150 + rng() * 90, (rng() - 0.5) * 1400);
    group.add(cloud);
    clouds.push({ mesh: cloud, speed: 2.2 + rng() * 2.6 });
  }

  // Soaring campus birds gliding above Main Building & Gymkhana Lake
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x262930, side: THREE.DoubleSide });
  const birds: BirdState[] = [];
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, 0, -0.3, 0, 0, 0.3, 1.25, 0.1, 0]), 3),
  );
  for (let i = 0; i < 12; i++) {
    const bGroup = new THREE.Group();
    const wingL = new THREE.Mesh(wingGeo, birdMat);
    wingL.scale.x = -1;
    const wingR = new THREE.Mesh(wingGeo, birdMat);
    bGroup.add(wingL, wingR);
    group.add(bGroup);

    const nearLake = i >= 7;
    birds.push({
      mesh: bGroup,
      wingL,
      wingR,
      centerX: nearLake ? -160 : 0,
      centerZ: nearLake ? 32 : -10,
      radius: (nearLake ? 22 : 34) + rng() * 35,
      height: 36 + rng() * 22,
      angle: rng() * Math.PI * 2,
      speed: 0.24 + rng() * 0.16,
      flapSpeed: 4.5 + rng() * 2.2,
    });
  }

  return {
    group,
    applyPreset: (preset: TimePreset) => {
      skyUniforms.uTopColor.value.set(preset.skyTop);
      skyUniforms.uMidColor.value.set(preset.skyMid);
      skyUniforms.uHorizonColor.value.set(preset.skyHorizon);
      starMat.opacity = preset.starsOpacity;
      cloudMat.color.set(preset.id === 'night' ? 0x3b4d6b : preset.id === 'golden' ? 0xffcfb0 : 0xf8fbff);

      const elev = THREE.MathUtils.degToRad(preset.sunElevation);
      const azim = THREE.MathUtils.degToRad(preset.sunAzimuth);
      const dir = new THREE.Vector3(
        Math.cos(elev) * Math.sin(azim),
        Math.sin(elev),
        Math.cos(elev) * Math.cos(azim),
      ).normalize();

      sunDisc.position.copy(dir).multiplyScalar(1850);
      sunDisc.lookAt(0, 0, 0);
      sunDiscMat.color.set(preset.id === 'night' ? 0xdbeafe : preset.id === 'golden' ? 0xffb36b : 0xfff7dc);
      return dir;
    },
    update: (time: number, dt: number) => {
      for (const c of clouds) {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 1300) c.mesh.position.x = -1300;
      }
      for (const b of birds) {
        b.angle += b.speed * dt;
        const x = b.centerX + Math.cos(b.angle) * b.radius;
        const z = b.centerZ + Math.sin(b.angle) * b.radius;
        const y = b.height + Math.sin(time * 0.8 + b.angle) * 2.2;
        b.mesh.position.set(x, y, z);
        b.mesh.rotation.y = Math.atan2(-Math.sin(b.angle), Math.cos(b.angle));
        const flap = Math.sin(time * b.flapSpeed + b.radius) * 0.55;
        b.wingL.rotation.z = -flap;
        b.wingR.rotation.z = flap;
      }
    },
  };
}
