import { REAL_BOUNDS, REAL_CAMPUS, REAL_LANDMARKS } from '../data/campusData';

/**
 * Renders the real 1:1 OpenStreetMap IIT Kharagpur campus onto both
 * the corner minimap and the interactive full-screen fast-travel map.
 */
export class CampusMapRenderer {
  private miniCanvas: HTMLCanvasElement;
  private miniCtx: CanvasRenderingContext2D;
  private fullCanvas: HTMLCanvasElement;
  private fullCtx: CanvasRenderingContext2D;
  private baseCache: HTMLCanvasElement;

  private readonly spanX = REAL_BOUNDS.maxX - REAL_BOUNDS.minX;
  private readonly spanZ = REAL_BOUNDS.maxZ - REAL_BOUNDS.minZ;
  private readonly scale: number;
  private readonly padX: number;
  private readonly padY: number;
  private readonly cacheW = 800;
  private readonly cacheH = 400;

  constructor(miniCanvas: HTMLCanvasElement, fullCanvas: HTMLCanvasElement) {
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas.getContext('2d')!;
    this.fullCanvas = fullCanvas;
    this.fullCtx = fullCanvas.getContext('2d')!;

    this.fullCanvas.width = this.cacheW;
    this.fullCanvas.height = this.cacheH;
    this.miniCanvas.width = 216;
    this.miniCanvas.height = 114;

    const sx = (this.cacheW - 18) / this.spanX;
    const sz = (this.cacheH - 18) / this.spanZ;
    this.scale = Math.min(sx, sz);
    this.padX = (this.cacheW - this.spanX * this.scale) / 2;
    this.padY = (this.cacheH - this.spanZ * this.scale) / 2;

    this.baseCache = document.createElement('canvas');
    this.baseCache.width = this.cacheW;
    this.baseCache.height = this.cacheH;
    this.renderStaticBase();
  }

  private toPx(x: number, z: number, w: number, h: number): [number, number] {
    const ux = ((x - REAL_BOUNDS.minX) * this.scale + this.padX) / this.cacheW;
    const uy = ((z - REAL_BOUNDS.minZ) * this.scale + this.padY) / this.cacheH;
    return [ux * w, uy * h];
  }

  private renderStaticBase(): void {
    const ctx = this.baseCache.getContext('2d')!;
    const w = this.cacheW;
    const h = this.cacheH;

    ctx.fillStyle = '#2d5336';
    ctx.fillRect(0, 0, w, h);

    // Parks, pitches, stadiums, swimming pool & TSG Lake (with real inner island!)
    for (const a of REAL_CAMPUS.areas) {
      if (a.pts.length < 3) continue;
      ctx.beginPath();
      a.pts.forEach(([x, z], i) => {
        const [px, py] = this.toPx(x, z, w, h);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      if (a.kind === 'water') {
        for (const hole of a.holes) {
          hole.forEach(([x, z], i) => {
            const [px, py] = this.toPx(x, z, w, h);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
        }
        ctx.fillStyle = '#2d92b5';
        ctx.fill('evenodd');
      } else if (a.kind === 'swimming_pool') {
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
      } else if (a.kind === 'stadium' || a.kind === 'pitch') {
        ctx.fillStyle = '#479440';
        ctx.fill();
      } else {
        ctx.fillStyle = '#3e7342';
        ctx.fill();
      }
    }

    // Real roads & footpaths
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of REAL_CAMPUS.roads) {
      ctx.beginPath();
      r.pts.forEach(([x, z], i) => {
        const [px, py] = this.toPx(x, z, w, h);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      const isMain = r.hw === 'primary' || r.hw === 'secondary' || r.hw === 'tertiary';
      ctx.strokeStyle = isMain ? '#20262e' : 'rgba(32, 38, 46, 0.55)';
      ctx.lineWidth = Math.max(0.8, r.w * this.scale * (isMain ? 1.05 : 0.7));
      ctx.stroke();
    }

    // All 291 real building footprints
    for (const b of REAL_CAMPUS.buildings) {
      if (b.pts.length < 3) continue;
      ctx.beginPath();
      b.pts.forEach(([x, z], i) => {
        const [px, py] = this.toPx(x, z, w, h);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle =
        b.style === 'main_building'
          ? '#d96b4d'
          : b.style === 'modern_glass'
            ? '#60a5fa'
            : b.style.startsWith('hostel')
              ? '#c4b5fd'
              : b.style.startsWith('academic')
                ? '#f5c26b'
                : 'rgba(218, 212, 200, 0.7)';
      ctx.fill();
    }

    // North indicator & OpenStreetMap credit
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(w - 34, 8, 26, 22);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', w - 21, 19);

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('© OpenStreetMap contributors', w - 10, h - 8);
  }

  private drawPlayerArrow(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    yaw: number,
    size: number,
  ): void {
    const angle = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-angle);
    ctx.beginPath();
    ctx.moveTo(0, size * 1.25);
    ctx.lineTo(-size * 0.78, -size * 0.85);
    ctx.lineTo(0, -size * 0.45);
    ctx.lineTo(size * 0.78, -size * 0.85);
    ctx.closePath();
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#111827';
    ctx.stroke();
    ctx.restore();
  }

  updateMini(playerX: number, playerZ: number, playerYaw: number): void {
    const w = this.miniCanvas.width;
    const h = this.miniCanvas.height;
    this.miniCtx.clearRect(0, 0, w, h);
    this.miniCtx.drawImage(this.baseCache, 0, 0, w, h);
    const [px, py] = this.toPx(playerX, playerZ, w, h);
    this.drawPlayerArrow(this.miniCtx, px, py, playerYaw, 4.8);
  }

  renderFull(playerX: number, playerZ: number, playerYaw: number): void {
    const w = this.fullCanvas.width;
    const h = this.fullCanvas.height;
    const ctx = this.fullCtx;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.baseCache, 0, 0, w, h);

    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const lm of REAL_LANDMARKS) {
      const [lx, ly] = this.toPx(lm.x, lm.z, w, h);
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const text = lm.shortName;
      const tw = ctx.measureText(text).width + 6;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(lx - tw / 2, ly - 18, tw, 13);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(text, lx, ly - 11.5);
    }

    const [px, py] = this.toPx(playerX, playerZ, w, h);
    this.drawPlayerArrow(ctx, px, py, playerYaw, 7.5);
  }

  pickTeleportTarget(clientX: number, clientY: number): { x: number; z: number; yaw?: number; label: string } {
    const rect = this.fullCanvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * this.cacheW;
    const py = ((clientY - rect.top) / rect.height) * this.cacheH;
    const wx = (px - this.padX) / this.scale + REAL_BOUNDS.minX;
    const wz = (py - this.padY) / this.scale + REAL_BOUNDS.minZ;

    for (const lm of REAL_LANDMARKS) {
      if (Math.hypot(wx - lm.x, wz - lm.z) < 65) {
        return { x: lm.spawnX, z: lm.spawnZ, yaw: lm.spawnYaw, label: lm.name };
      }
    }
    return { x: wx, z: wz, label: `Campus (${Math.round(wx)}m, ${Math.round(wz)}m)` };
  }
}
