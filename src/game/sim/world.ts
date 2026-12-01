// Collision is expressed as one ray primitive so the same rules run against
// Google's photoreal Karachi mesh in the browser and simple boxes in tests.
export type Vec = { x: number; y: number; z: number };
export type Hit = { point: Vec; normal: Vec; distance: number };
export interface WorldQuery {
  ray(origin: Vec, dir: Vec, max: number): Hit | null;
}
export type Box = { x: number; z: number; w: number; d: number; h: number };

export const v3 = (x = 0, y = 0, z = 0): Vec => ({ x, y, z });
export const len = (a: Vec) => Math.hypot(a.x, a.y, a.z);
export const norm = (a: Vec): Vec => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Ground plane at y=0 plus axis-aligned buildings (slab test). */
export class BoxQuery implements WorldQuery {
  constructor(public boxes: Box[]) {}
  ray(o: Vec, dRaw: Vec, max: number): Hit | null {
    const d = norm(dRaw);
    let best: Hit | null = null;
    if (d.y < -1e-6) {
      const t = -o.y / d.y;
      if (t >= 0 && t <= max) best = { point: { x: o.x + d.x * t, y: 0, z: o.z + d.z * t }, normal: v3(0, 1, 0), distance: t };
    }
    for (const b of this.boxes) {
      const min = [b.x - b.w / 2, 0, b.z - b.d / 2], mx = [b.x + b.w / 2, b.h, b.z + b.d / 2];
      const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
      let tNear = -Infinity, tFar = Infinity, axis = 0, sign = 1;
      let miss = false;
      for (let i = 0; i < 3; i++) {
        const oi = oo[i] ?? 0, di = dd[i] ?? 0, lo = min[i] ?? 0, hi = mx[i] ?? 0;
        if (Math.abs(di) < 1e-9) { if (oi < lo || oi > hi) { miss = true; break; } continue; }
        let t1 = (lo - oi) / di, t2 = (hi - oi) / di, s = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; }
        if (t1 > tNear) { tNear = t1; axis = i; sign = s; }
        tFar = Math.min(tFar, t2);
      }
      if (miss || tNear > tFar || tNear < 0 || tNear > max) continue;
      if (best && tNear >= best.distance) continue;
      const n = v3(); if (axis === 0) n.x = sign; else if (axis === 1) n.y = sign; else n.z = sign;
      best = { point: { x: o.x + d.x * tNear, y: o.y + d.y * tNear, z: o.z + d.z * tNear }, normal: n, distance: tNear };
    }
    return best;
  }
}