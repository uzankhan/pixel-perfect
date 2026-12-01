import type { Box, Vec } from './world';
import { ROAD_PATHS } from './karachiRoads';

export type Level = {
  name: 'karachi' | 'fallback';
  spawn: { x: number; z: number };
  roads: [number, number][][];
  rings: { x: number; z: number; above: number }[];
  bomb: { x: number; z: number };
  thugs: { x: number; z: number }[];
};

function along(path: [number, number][], f: number): { x: number; z: number } {
  const p = path[Math.min(path.length - 1, Math.max(0, Math.round(f * (path.length - 1))))] ?? [0, 0];
  return { x: p[0], z: p[1] };
}
const roadA = ROAD_PATHS[0] ?? [];
const roadB = ROAD_PATHS[1] ?? [];

// Rings hang above real Clifton streets so the race follows the city's corridors.
export const KARACHI: Level = {
  name: 'karachi',
  spawn: { x: 0, z: 0 },
  roads: ROAD_PATHS,
  rings: [0.3, 0.38, 0.46, 0.54, 0.62, 0.7].map((f, i) => ({ ...along(roadA, f), above: 40 + (i % 3) * 14 })),
  bomb: along(roadB, 0.35),
  thugs: [0.5, 0.52, 0.55].map(f => along(roadB, f)),
};

export function fallbackBoxes(): Box[] {
  const boxes: Box[] = [];
  for (let row = -9; row <= 5; row++) {
    for (let col = -5; col <= 5; col++) {
      if (col === 0) continue;
      const s = Math.abs(Math.sin(row * 127.1 + col * 311.7) * 43758.5453) % 1;
      boxes.push({ x: col * 52, z: row * 52, w: 28 + s * 8, d: 28 + (1 - s) * 7, h: 30 + s * 110 });
    }
  }
  boxes.push({ x: 0, z: 110, w: 30, d: 24, h: 92 });
  return boxes;
}
export const FALLBACK: Level = {
  name: 'fallback',
  spawn: { x: 0, z: 110 },
  roads: [-4, -2, 2, 4].map(c => [[c * 52 + 26, 300], [c * 52 + 26, -480]] as [number, number][]).concat([[[0, 300], [0, -480]]]),
  rings: [20, -60, -150, -240, -330, -420].map((z, i) => ({ x: (i % 2 ? -6 : 6), z, above: 50 + (i % 3) * 14 })),
  bomb: { x: -52, z: -104 },
  thugs: [{ x: 4, z: -50 }, { x: -4, z: -55 }, { x: 0, z: -62 }],
};
export type RingPos = Vec;