import * as THREE from 'three';
import { QUALITY_CONFIG, QUALITY_ORDER, TIME_ORDER, TIME_PRESETS } from './constants';
import { PlayerController } from './entities/player';
import { findNearestRealLandmark, REAL_LANDMARKS } from './data/campusData';
import { buildCampusEntities, CampusEntitiesHandle } from './entities/campusEntities';
import { RealCampusCollision } from './world/collision';
import { buildHeroLandmarks, HeroLandmarksHandle } from './world/landmarks';
import { buildRealWorld, RealWorldHandle } from './world/realWorld';
import { QualityId, TimeOfDayId } from './types';
import { CampusHud } from './ui/hud';
import { CampusMapRenderer } from './ui/minimap';
import { clamp } from './utils';
import { buildSky, SkyHandle } from './world/sky';

export class OpenKGPEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;

  private collision = new RealCampusCollision();
  private player = new PlayerController();
  private sky: SkyHandle;
  private world: RealWorldHandle;
  private heroes: HeroLandmarksHandle;
  private entities: CampusEntitiesHandle;

  private hud: CampusHud;
  private mapRenderer: CampusMapRenderer;

  private keys = new Set<string>();
  private started = false;
  private mapOpen = false;
  private firstPerson = false;
  private showLabels = true;
  private timeId: TimeOfDayId = 'afternoon';
  private qualityId: QualityId = 'balanced';

  // Camera orbit state — behind player (West) looking East toward real Main Building!
  private camYaw = -Math.PI / 2;
  private camPitch = 0.2;
  private camDist = 18.5;
  private camTargetPos = new THREE.Vector3();
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private labelEls: { el: HTMLDivElement; pos: THREE.Vector3 }[] = [];
  private projVec = new THREE.Vector3();

  private lastFrame = 0;
  private elapsed = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private rafId = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#cce2f0', 260, 1250);

    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.3,
      2600,
    );

    this.hemiLight = new THREE.HemisphereLight('#bfe3ff', '#5d7b46', 0.95);
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.28);
    this.sunLight = new THREE.DirectionalLight('#fff5df', 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.bias = -0.0006;
    const sc = this.sunLight.shadow.camera;
    sc.near = 10;
    sc.far = 520;
    sc.left = -160;
    sc.right = 160;
    sc.top = 160;
    sc.bottom = -160;
    this.scene.add(this.hemiLight, this.ambientLight, this.sunLight, this.sunLight.target);

    this.sky = buildSky();
    this.world = buildRealWorld();
    this.heroes = buildHeroLandmarks();
    this.entities = buildCampusEntities();

    this.scene.add(
      this.sky.group,
      this.world.group,
      this.heroes.group,
      this.entities.group,
      this.player.group,
    );

    this.hud = new CampusHud({
      onStart: () => this.startExploring(),
      onCycleTime: () => this.cycleTime(),
      onToggleCamera: () => this.toggleCamera(),
      onToggleCycle: () => this.toggleCycle(),
      onCycleQuality: () => this.cycleQuality(),
      onToggleMap: () => this.toggleMap(),
      onTeleportLandmark: (id) => this.teleportToLandmark(id),
      onFullMapClick: (cx, cy) => {
        const target = this.mapRenderer.pickTeleportTarget(cx, cy);
        this.player.teleport(target.x, target.z, target.yaw ?? this.player.yaw);
        if (target.yaw !== undefined) {
          this.camYaw = target.yaw + Math.PI;
        }
        this.toggleMap(false);
        this.hud.showToast(`Jumped to ${target.label}`);
      },
    });
    this.mapRenderer = new CampusMapRenderer(this.hud.miniCanvas, this.hud.fullCanvas);

    for (const lm of REAL_LANDMARKS) {
      const el = document.createElement('div');
      el.className = 'world-label';
      el.textContent = lm.shortName;
      this.hud.labelsLayer.appendChild(el);
      this.labelEls.push({ el, pos: new THREE.Vector3(lm.x, lm.labelHeight, lm.z) });
    }

    this.applyTimePreset(this.timeId);
    this.applyQuality(this.qualityId);
    this.bindEvents(canvas);
    this.hud.setReady('Real 1:1 IIT KGP map loaded · © OpenStreetMap contributors');

    this.lastFrame = performance.now();
    this.animate(this.lastFrame);
  }

  private bindEvents(canvas: HTMLCanvasElement): void {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      if (!this.started) return;

      if (code === 'KeyM') {
        this.toggleMap();
      } else if (code === 'Escape' && this.mapOpen) {
        this.toggleMap(false);
      } else if (code === 'KeyT') {
        this.cycleTime();
      } else if (code === 'KeyV') {
        this.toggleCamera();
      } else if (code === 'KeyC') {
        this.toggleCycle();
      } else if (code === 'KeyL') {
        this.showLabels = !this.showLabels;
        this.hud.labelsLayer.classList.toggle('hidden', !this.showLabels);
        this.hud.showToast(this.showLabels ? 'Landmark labels on' : 'Landmark labels hidden');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.started || this.mapOpen) return;
      this.dragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.started || this.mapOpen) return;
      if (document.pointerLockElement === canvas) {
        this.camYaw -= e.movementX * 0.004;
        this.camPitch = clamp(this.camPitch + e.movementY * 0.0035, -0.3, 1.15);
      } else if (this.dragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.camYaw -= dx * 0.0055;
        this.camPitch = clamp(this.camPitch + dy * 0.0045, -0.15, 1.18);
      }
    });

    canvas.addEventListener('dblclick', () => {
      if (!this.started || this.mapOpen) return;
      if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      } else {
        canvas.requestPointerLock?.();
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.started || this.mapOpen) return;
        this.camDist = clamp(this.camDist + e.deltaY * 0.05, 5.5, 140);
        if (this.firstPerson && e.deltaY > 0) {
          this.firstPerson = false;
          this.player.setVisibleForFirstPerson(false);
          this.hud.setFirstPerson(false);
        }
      },
      { passive: true },
    );
  }

  private startExploring(): void {
    this.started = true;
    this.hud.enterGame();
    this.hud.showToast('Real IIT Kharagpur loaded! Press C to cycle, M for full map.');
  }

  private cycleTime(): void {
    const idx = TIME_ORDER.indexOf(this.timeId);
    this.timeId = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
    this.applyTimePreset(this.timeId);
    this.hud.showToast(`Sky: ${TIME_PRESETS[this.timeId].label}`);
  }

  private applyTimePreset(id: TimeOfDayId): void {
    const p = TIME_PRESETS[id];
    const cfg = QUALITY_CONFIG[this.qualityId];
    const sunDir = this.sky.applyPreset(p);
    this.sunLight.color.set(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.copy(sunDir).multiplyScalar(220);

    this.hemiLight.color.set(p.hemiSky);
    this.hemiLight.groundColor.set(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.ambientLight.intensity = p.ambientIntensity;

    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(p.fogColor);
    fog.near = Math.max(200, p.fogNear * 2.2) * cfg.fogScale;
    fog.far = Math.max(700, p.fogFar * 3.1) * cfg.fogScale;

    this.renderer.toneMappingExposure = p.exposure;
    this.world.lampBulbMat.emissiveIntensity = p.lampEmissive;
    this.entities.headlightMat.emissiveIntensity = p.lampEmissive;
    for (const wm of this.world.windowMaterials) {
      wm.emissiveIntensity = p.windowEmissive;
    }
    this.hud.setTime(id);
  }

  private toggleCamera(): void {
    this.firstPerson = !this.firstPerson;
    this.player.setVisibleForFirstPerson(this.firstPerson);
    this.hud.setFirstPerson(this.firstPerson);
    this.camPitch = this.firstPerson ? 0.04 : 0.22;
    this.hud.showToast(this.firstPerson ? 'First-person view' : 'Third-person view');
  }

  private toggleCycle(): void {
    const riding = this.player.toggleCycle();
    this.hud.setRidingCycle(riding);
    this.hud.showToast(riding ? 'Mounted cycle (Shift for turbo!)' : 'Back on foot');
  }

  private cycleQuality(): void {
    const idx = QUALITY_ORDER.indexOf(this.qualityId);
    this.qualityId = QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length];
    this.applyQuality(this.qualityId);
    this.hud.showToast(`Graphics: ${QUALITY_CONFIG[this.qualityId].label}`);
  }

  private applyQuality(id: QualityId): void {
    const cfg = QUALITY_CONFIG[id];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.dpr));
    this.renderer.shadowMap.enabled = cfg.shadows;
    this.sunLight.castShadow = cfg.shadows;
    if (this.sunLight.shadow.mapSize.x !== cfg.shadowSize) {
      this.sunLight.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.applyTimePreset(this.timeId);
    this.hud.setQuality(id);
  }

  private toggleMap(force?: boolean): void {
    this.mapOpen = force ?? !this.mapOpen;
    this.hud.setMapOpen(this.mapOpen);
    if (this.mapOpen) {
      document.exitPointerLock?.();
      this.mapRenderer.renderFull(this.player.pos.x, this.player.pos.z, this.player.yaw);
    }
  }

  private teleportToLandmark(id: string): void {
    const lm = REAL_LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    this.player.teleport(lm.spawnX, lm.spawnZ, lm.spawnYaw);
    this.camYaw = lm.spawnYaw + Math.PI;
    this.toggleMap(false);
    this.hud.showToast(`Jumped to ${lm.name}`);
  }

  private updateCamera(): void {
    if (!this.started) {
      const a = this.elapsed * 0.12 - Math.PI * 0.35;
      const dist = 148;
      this.camera.position.set(
        -10 + Math.sin(a) * dist,
        68 + Math.sin(this.elapsed * 0.25) * 5,
        -16 + Math.cos(a) * dist,
      );
      this.camera.lookAt(-10, 18, -16);
      return;
    }

    if (this.firstPerson) {
      const eyeY = this.player.pos.y + (this.player.ridingCycle ? 2.15 : 1.9);
      this.camera.position.set(this.player.pos.x, eyeY, this.player.pos.z);
      const lookX = -Math.sin(this.camYaw) * Math.cos(this.camPitch);
      const lookY = -Math.sin(this.camPitch);
      const lookZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch);
      this.camera.lookAt(
        this.camera.position.x + lookX * 10,
        this.camera.position.y + lookY * 10,
        this.camera.position.z + lookZ * 10,
      );
      return;
    }

    const focusY = this.player.pos.y + 3.0;
    const horiz = Math.cos(this.camPitch) * this.camDist;
    const cx = this.player.pos.x + Math.sin(this.camYaw) * horiz;
    const cy = Math.max(1.4, focusY + Math.sin(this.camPitch) * this.camDist);
    const cz = this.player.pos.z + Math.cos(this.camYaw) * horiz;
    this.camTargetPos.set(cx, cy, cz);
    this.camera.position.lerp(this.camTargetPos, 0.22);
    this.camera.lookAt(this.player.pos.x, focusY, this.player.pos.z);
  }

  private updateLabels(): void {
    if (!this.started || !this.showLabels) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const item of this.labelEls) {
      const dist = this.camera.position.distanceTo(item.pos);
      if (dist > 480 || dist < 45) {
        item.el.style.display = 'none';
        continue;
      }
      this.projVec.copy(item.pos).project(this.camera);
      if (this.projVec.z > 1) {
        item.el.style.display = 'none';
        continue;
      }
      const sx = (this.projVec.x * 0.5 + 0.5) * w;
      const sy = (-this.projVec.y * 0.5 + 0.5) * h;
      item.el.style.display = 'block';
      item.el.style.left = `${sx}px`;
      item.el.style.top = `${sy}px`;
      item.el.style.opacity = `${clamp(1.2 - dist / 480, 0.25, 0.9)}`;
    }
  }

  private animate = (now: number): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.elapsed += dt;

    if (this.started && !this.mapOpen) {
      const forward =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const right =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const jump = this.keys.has('Space');
      this.player.update(
        dt,
        { forward, right, sprint, jump },
        this.camYaw,
        (pos, px, pz, r) => this.collision.resolve(pos, px, pz, r),
      );

      const preset = TIME_PRESETS[this.timeId];
      const elev = THREE.MathUtils.degToRad(preset.sunElevation);
      const azim = THREE.MathUtils.degToRad(preset.sunAzimuth);
      this.sunLight.target.position.set(this.player.pos.x, 0, this.player.pos.z);
      this.sunLight.position.set(
        this.player.pos.x + Math.cos(elev) * Math.sin(azim) * 220,
        Math.sin(elev) * 220,
        this.player.pos.z + Math.cos(elev) * Math.cos(azim) * 220,
      );
    }

    this.sky.update(this.elapsed, dt);
    this.world.update(this.elapsed, dt);
    this.heroes.update(this.elapsed);
    this.entities.update(this.elapsed, dt);

    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
    this.updateLabels();

    if (this.started) {
      this.mapRenderer.updateMini(this.player.pos.x, this.player.pos.z, this.player.yaw);
      const lm = findNearestRealLandmark(this.player.pos.x, this.player.pos.z);
      this.hud.setLocation(lm.name, this.player.pos.x, this.player.pos.z);
    }

    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.hud.setFps(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.renderer.dispose();
  }
}
