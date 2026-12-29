import * as THREE from 'three';

/** Deterministic seeded PRNG (Mulberry32) so the campus layout is identical every load. */
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function angleLerp(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return wx * wx + wz * wz;
  const t = clamp((wx * vx + wz * vz) / lenSq, 0, 1);
  const cx = ax + t * vx;
  const cz = az + t * vz;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/** Shared helper for crisp low-poly flat-shaded standard material. */
export function lowPolyMat(
  color: THREE.ColorRepresentation,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
    ...opts,
  });
}

/** Create a crisp canvas texture for building signboards or road markings. */
export function makeTextTexture(
  text: string,
  options: {
    width?: number;
    height?: number;
    bg?: string;
    fg?: string;
    border?: string;
    fontSize?: number;
    subtext?: string;
  } = {},
): THREE.CanvasTexture {
  const width = options.width ?? 512;
  const height = options.height ?? 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = options.bg ?? '#1f2937';
  ctx.fillRect(0, 0, width, height);

  if (options.border) {
    ctx.strokeStyle = options.border;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, width - 12, height - 12);
  }

  ctx.fillStyle = options.fg ?? '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const maxTextW = width - 40;

  if (options.subtext) {
    ctx.font = `700 ${options.fontSize ?? 44}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(text, width / 2, height * 0.42, maxTextW);
    ctx.font = `500 ${Math.round((options.fontSize ?? 44) * 0.46)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText(options.subtext, width / 2, height * 0.74, maxTextW);
  } else {
    ctx.font = `700 ${options.fontSize ?? 44}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(text, width / 2, height / 2, maxTextW);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

/** Sample a polyline at normalized distance t in [0, 1]. */
export function samplePolyline(
  points: [number, number][],
  closed: boolean,
  t: number,
): { x: number; z: number; dx: number; dz: number } {
  const segCount = closed ? points.length : points.length - 1;
  const lengths: number[] = [];
  let total = 0;
  for (let i = 0; i < segCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lengths.push(l);
    total += l;
  }
  const wrapped = closed ? ((t % 1) + 1) % 1 : clamp(t, 0, 1);
  let target = wrapped * total;
  for (let i = 0; i < segCount; i++) {
    const l = lengths[i];
    if (target <= l || i === segCount - 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const u = l > 1e-5 ? clamp(target / l, 0, 1) : 0;
      return {
        x: lerp(a[0], b[0], u),
        z: lerp(a[1], b[1], u),
        dx: (b[0] - a[0]) / (l || 1),
        dz: (b[1] - a[1]) / (l || 1),
      };
    }
    target -= l;
  }
  return { x: points[0][0], z: points[0][1], dx: 1, dz: 0 };
}

export function polylineLength(points: [number, number][], closed: boolean): number {
  const segCount = closed ? points.length : points.length - 1;
  let total = 0;
  for (let i = 0; i < segCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
}
