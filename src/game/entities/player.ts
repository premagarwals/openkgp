import * as THREE from 'three';
import { angleLerp, lowPolyMat } from '../utils';

export interface PlayerInput {
  forward: number;
  right: number;
  sprint: boolean;
  jump: boolean;
}

export class PlayerController {
  readonly group = new THREE.Group();
  readonly pos = new THREE.Vector3(-84, 0, -16);
  yaw = Math.PI / 2; // Start facing East across Bidhan Chowk oval toward Main Building!
  ridingCycle = false;

  private velocityY = 0;
  private grounded = true;
  private walkPhase = 0;

  private characterRoot = new THREE.Group();
  private cycleRoot = new THREE.Group();
  private armL!: THREE.Mesh;
  private armR!: THREE.Mesh;
  private legL!: THREE.Mesh;
  private legR!: THREE.Mesh;
  private wheelFront!: THREE.Mesh;
  private wheelRear!: THREE.Mesh;

  constructor() {
    this.buildCharacter();
    this.buildCycle();
    this.cycleRoot.visible = false;
    this.group.add(this.characterRoot, this.cycleRoot);
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
  }

  private buildCharacter(): void {
    const skin = lowPolyMat(0xd9a074);
    const hair = lowPolyMat(0x231d19);
    const shirt = lowPolyMat(0xf59e0b); // Distinct warm amber polo so player pops visually
    const pants = lowPolyMat(0x273549);
    const pack = lowPolyMat(0x334155);
    const shoe = lowPolyMat(0xe5e7eb);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.24, 0.78, 0.24);
    legGeo.translate(0, -0.39, 0);
    this.legL = new THREE.Mesh(legGeo, pants);
    this.legL.position.set(-0.15, 0.86, 0);
    this.legL.castShadow = true;
    this.legR = new THREE.Mesh(legGeo, pants);
    this.legR.position.set(0.15, 0.86, 0);
    this.legR.castShadow = true;

    const shoeGeo = new THREE.BoxGeometry(0.26, 0.14, 0.36);
    const sL = new THREE.Mesh(shoeGeo, shoe);
    sL.position.set(0, -0.76, 0.06);
    const sR = new THREE.Mesh(shoeGeo, shoe);
    sR.position.set(0, -0.76, 0.06);
    this.legL.add(sL);
    this.legR.add(sR);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.34), shirt);
    torso.position.y = 1.24;
    torso.castShadow = true;

    // Backpack
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.22), pack);
    backpack.position.set(0, 1.26, -0.26);
    backpack.castShadow = true;

    // Arms
    const armGeo = new THREE.BoxGeometry(0.2, 0.64, 0.2);
    armGeo.translate(0, -0.28, 0);
    this.armL = new THREE.Mesh(armGeo, skin);
    this.armL.position.set(-0.42, 1.54, 0);
    this.armL.castShadow = true;
    this.armR = new THREE.Mesh(armGeo, skin);
    this.armR.position.set(0.42, 1.54, 0);
    this.armR.castShadow = true;

    // Head + hair
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), skin);
    head.position.y = 1.88;
    head.castShadow = true;
    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.5), hair);
    hairCap.position.y = 2.08;
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.14), hair);
    hairBack.position.set(0, 1.96, -0.2);

    this.characterRoot.add(this.legL, this.legR, torso, backpack, this.armL, this.armR, head, hairCap, hairBack);
  }

  private buildCycle(): void {
    const frameMat = lowPolyMat(0xe11d48, { metalness: 0.35, roughness: 0.45 });
    const tireMat = lowPolyMat(0x1f2328);
    const metalMat = lowPolyMat(0xd1d5db, { metalness: 0.5, roughness: 0.35 });

    const wheelGeo = new THREE.TorusGeometry(0.42, 0.065, 6, 12);
    this.wheelFront = new THREE.Mesh(wheelGeo, tireMat);
    this.wheelFront.rotation.y = Math.PI / 2;
    this.wheelFront.position.set(0, 0.44, 0.68);
    this.wheelFront.castShadow = true;

    this.wheelRear = new THREE.Mesh(wheelGeo, tireMat);
    this.wheelRear.rotation.y = Math.PI / 2;
    this.wheelRear.position.set(0, 0.44, -0.68);
    this.wheelRear.castShadow = true;

    // Simple frame diamond bars
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.96), frameMat);
    topBar.position.set(0, 0.88, 0.02);
    const downBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.98), frameMat);
    downBar.position.set(0, 0.66, 0.12);
    downBar.rotation.x = -0.45;
    const seatPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.66, 0.08), metalMat);
    seatPost.position.set(0, 0.78, -0.32);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.08), frameMat);
    fork.position.set(0, 0.76, 0.58);
    fork.rotation.x = -0.22;

    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.07), metalMat);
    handlebar.position.set(0, 1.12, 0.52);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.34), tireMat);
    seat.position.set(0, 1.12, -0.34);

    // Subtle front basket (iconic KGP cycle vibe)
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.26), metalMat);
    basket.position.set(0, 1.0, 0.72);

    this.cycleRoot.add(
      this.wheelFront,
      this.wheelRear,
      topBar,
      downBar,
      seatPost,
      fork,
      handlebar,
      seat,
      basket,
    );
  }

  toggleCycle(): boolean {
    this.ridingCycle = !this.ridingCycle;
    this.cycleRoot.visible = this.ridingCycle;
    this.characterRoot.position.y = this.ridingCycle ? 0.34 : 0;
    this.characterRoot.position.z = this.ridingCycle ? -0.18 : 0;
    this.characterRoot.rotation.x = this.ridingCycle ? 0.2 : 0;
    return this.ridingCycle;
  }

  teleport(x: number, z: number, yaw = this.yaw): void {
    this.pos.set(x, 0, z);
    this.yaw = yaw;
    this.velocityY = 0;
    this.grounded = true;
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
  }

  setVisibleForFirstPerson(isFirstPerson: boolean): void {
    this.characterRoot.visible = !isFirstPerson;
    this.cycleRoot.visible = this.ridingCycle;
  }

  update(
    dt: number,
    input: PlayerInput,
    cameraYaw: number,
    resolveCollision: (pos: { x: number; z: number }, prevX: number, prevZ: number, radius: number) => void,
  ): void {
    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    const moveMag = Math.hypot(input.forward, input.right);
    const baseSpeed = this.ridingCycle ? 22.0 : 8.5;
    const sprintMul = input.sprint ? (this.ridingCycle ? 1.65 : 1.75) : 1.0;
    const speed = baseSpeed * sprintMul;

    if (moveMag > 0.01) {
      const f = input.forward / Math.max(1, moveMag);
      const r = input.right / Math.max(1, moveMag);

      // Camera-relative horizontal movement (camera looks toward -sin(yaw), -cos(yaw))
      const sinY = Math.sin(cameraYaw);
      const cosY = Math.cos(cameraYaw);
      const wx = -sinY * f + cosY * r;
      const wz = -cosY * f - sinY * r;

      this.pos.x += wx * speed * dt;
      this.pos.z += wz * speed * dt;

      const targetYaw = Math.atan2(wx, wz);
      this.yaw = angleLerp(this.yaw, targetYaw, Math.min(1, dt * 12));

      this.walkPhase += dt * speed * (this.ridingCycle ? 0.85 : 1.35);
    }

    // Jump & simple gravity
    if (input.jump && this.grounded) {
      this.velocityY = this.ridingCycle ? 6.2 : 8.2;
      this.grounded = false;
    }
    if (!this.grounded) {
      this.velocityY -= 22 * dt;
      this.pos.y += this.velocityY * dt;
      if (this.pos.y <= 0) {
        this.pos.y = 0;
        this.velocityY = 0;
        this.grounded = true;
      }
    }

    // Resolve building / lake / boundary collisions
    resolveCollision(this.pos, prevX, prevZ, this.ridingCycle ? 0.9 : 0.65);

    // Limb & wheel animation
    if (this.ridingCycle) {
      const pedal = moveMag > 0.01 ? Math.sin(this.walkPhase) * 0.45 : 0;
      this.legL.rotation.x = -0.35 + pedal;
      this.legR.rotation.x = -0.35 - pedal;
      this.armL.rotation.x = -0.82;
      this.armR.rotation.x = -0.82;
      this.wheelFront.rotation.x += (moveMag > 0.01 ? speed * dt * 2.1 : 0);
      this.wheelRear.rotation.x = this.wheelFront.rotation.x;
    } else {
      const swing = moveMag > 0.01 ? Math.sin(this.walkPhase) * 0.65 : 0;
      this.legL.rotation.x = swing;
      this.legR.rotation.x = -swing;
      this.armL.rotation.x = -swing * 0.8;
      this.armR.rotation.x = swing * 0.8;
    }

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
  }
}
