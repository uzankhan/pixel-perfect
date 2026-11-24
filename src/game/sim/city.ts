export type Vec = { x: number; y: number; z: number };
export type Building = { x: number; z: number; w: number; d: number; h: number; type: number };
export const SPAWN: Vec = { x: 0, y: 95, z: 98 };
export function createCity(): Building[] {
  const buildings: Building[] = [];
  for (let row = -11; row <= 5; row++) {
    for (let column = -5; column <= 5; column++) {
      if (column === 0) continue;
      const seed = Math.abs(Math.sin(row * 127.1 + column * 311.7) * 43758.5453) % 1;
      buildings.push({ x: column * 52, z: row * 52, w: 29 + seed * 8, d: 29 + (1 - seed) * 7, h: 35 + seed * 105, type: Math.floor(seed * 4) });
    }
  }
  buildings.push({ x: 0, z: 115, w: 34, d: 26, h: 92, type: 1 });
  return buildings;
}
export const raceRings: Vec[] = [
  { x: 0, y: 66, z: 20 }, { x: -8, y: 55, z: -70 },
  { x: 9, y: 85, z: -160 }, { x: -7, y: 60, z: -250 },
  { x: 6, y: 95, z: -350 }, { x: 0, y: 70, z: -440 },
];
export const hotspots: Vec[] = [{ x: 52, y: 0, z: -52 }, { x: -52, y: 0, z: -208 }];