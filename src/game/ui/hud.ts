import { REAL_LANDMARKS } from '../data/campusData';
import { QualityId, TimeOfDayId } from '../types';
import { QUALITY_CONFIG, TIME_PRESETS } from '../constants';

export interface HudCallbacks {
  onStart: () => void;
  onCycleTime: () => void;
  onToggleCamera: () => void;
  onToggleCycle: () => void;
  onCycleQuality: () => void;
  onToggleMap: () => void;
  onTeleportLandmark: (id: string) => void;
  onFullMapClick: (clientX: number, clientY: number) => void;
}

export class CampusHud {
  private welcomeEl = document.getElementById('welcome-overlay')!;
  private loadStatusEl = document.getElementById('load-status')!;
  private hudNodes = [
    document.getElementById('hud-top-left')!,
    document.getElementById('hud-top-right')!,
    document.getElementById('minimap-wrap')!,
    document.getElementById('hud-bottom-right')!,
  ];
  private fpsEl = document.getElementById('fps-badge')!;
  private zoneEl = document.getElementById('zone-name')!;
  private coordsEl = document.getElementById('coords-label')!;
  private timeIconEl = document.getElementById('time-icon')!;
  private timeLabelEl = document.getElementById('time-label')!;
  private camLabelEl = document.getElementById('cam-label')!;
  private cycleBtn = document.getElementById('btn-cycle')!;
  private cycleLabelEl = document.getElementById('cycle-label')!;
  private qualityLabelEl = document.getElementById('quality-label')!;
  private fullMapOverlay = document.getElementById('fullmap-overlay')!;
  private fullMapCanvas = document.getElementById('fullmap-canvas') as HTMLCanvasElement;
  private landmarkListEl = document.getElementById('landmark-list')!;
  private toastEl = document.getElementById('toast')!;
  readonly labelsLayer = document.getElementById('labels-layer')!;
  readonly miniCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  readonly fullCanvas = this.fullMapCanvas;

  private toastTimer = 0;

  constructor(callbacks: HudCallbacks) {
    document.getElementById('start-btn')!.addEventListener('click', callbacks.onStart);
    document.getElementById('btn-time')!.addEventListener('click', callbacks.onCycleTime);
    document.getElementById('btn-camera')!.addEventListener('click', callbacks.onToggleCamera);
    document.getElementById('btn-cycle')!.addEventListener('click', callbacks.onToggleCycle);
    document.getElementById('btn-quality')!.addEventListener('click', callbacks.onCycleQuality);
    document.getElementById('btn-map')!.addEventListener('click', callbacks.onToggleMap);
    document.getElementById('minimap-wrap')!.addEventListener('click', callbacks.onToggleMap);
    document.getElementById('fullmap-close')!.addEventListener('click', callbacks.onToggleMap);
    this.fullMapCanvas.addEventListener('click', (e) => {
      callbacks.onFullMapClick(e.clientX, e.clientY);
    });

    // Populate interactive landmark fast-travel list
    for (const lm of REAL_LANDMARKS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'landmark-item';
      btn.innerHTML = `<span class="lm-name">${lm.name}</span><span class="lm-cat">${lm.category}</span>`;
      btn.addEventListener('click', () => callbacks.onTeleportLandmark(lm.id));
      this.landmarkListEl.appendChild(btn);
    }
  }

  setReady(msg: string): void {
    this.loadStatusEl.textContent = msg;
  }

  enterGame(): void {
    this.welcomeEl.classList.add('hidden');
    for (const el of this.hudNodes) el.classList.remove('hidden');
    this.labelsLayer.classList.remove('hidden');
  }

  setMapOpen(open: boolean): void {
    this.fullMapOverlay.classList.toggle('hidden', !open);
  }

  setFps(fps: number): void {
    this.fpsEl.textContent = `${Math.round(fps)} FPS`;
  }

  setLocation(name: string, x: number, z: number): void {
    this.zoneEl.textContent = name;
    this.coordsEl.textContent = `${Math.round(x)}, ${Math.round(z)}`;
  }

  setTime(id: TimeOfDayId): void {
    const p = TIME_PRESETS[id];
    this.timeIconEl.textContent = p.icon;
    this.timeLabelEl.textContent = p.label;
  }

  setFirstPerson(fp: boolean): void {
    this.camLabelEl.textContent = fp ? '1st Person' : '3rd Person';
  }

  setRidingCycle(riding: boolean): void {
    this.cycleBtn.classList.toggle('active', riding);
    this.cycleLabelEl.textContent = riding ? '🚶 Walk' : '🚲 Ride';
  }

  setQuality(id: QualityId): void {
    this.qualityLabelEl.textContent = QUALITY_CONFIG[id].label;
  }

  showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.remove('hidden');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 2200);
  }
}
