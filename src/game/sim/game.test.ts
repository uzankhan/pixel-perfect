import { describe, expect, it } from 'vitest';
import { Game, emptyInput, FEEL } from './game';
import { BoxQuery } from './world';
import { FALLBACK } from './levels';

// A small test district: one tall tower ahead (north = -z) of a street.
const world = () => new BoxQuery([{ x: 0, z: -60, w: 30, d: 30, h: 120 }, { x: 0, z: 40, w: 20, d: 20, h: 30 }]);
const level = { ...FALLBACK, spawn: { x: 0, z: 40 } };
const make = () => { const g = new Game(world(), level); g.start(); return g; };
const run = (g: Game, s: number, i = emptyInput()) => { for (let k = 0; k < s * 60; k++) g.step(1 / 60, i); };

describe('Physics', () => {
  it('spawns perched on the rooftop below the spawn point', () => {
    const g = new Game(world(), level); expect(g.p.y).toBeCloseTo(30 + FEEL.radius, 3); expect(g.mode).toBe('PERCHED');
  });
  it('gravity accelerates a falling hero at the configured rate', () => {
    const g = make(); g.p = { x: 50, y: 200, z: 0 }; g.v = { x: 0, y: 0, z: 0 }; g.mode = 'AIR';
    run(g, 1); expect(g.v.y).toBeLessThan(-FEEL.gravity * .9); expect(g.v.y).toBeGreaterThan(-FEEL.gravity * 1.1);
  });
  it('a hard landing becomes a roll', () => {
    const g = make(); g.p = { x: 50, y: 3, z: 0 }; g.v = { x: 0, y: -40, z: 0 }; g.mode = 'AIR';
    g.step(1 / 20, emptyInput()); g.step(1 / 20, emptyInput()); expect(g.mode).toBe('ROLL');
  });
  it('a soft landing becomes a normal landing', () => {
    const h = make(); h.p = { x: 50, y: 1, z: 0 }; h.v = { x: 0, y: -10, z: 0 }; h.mode = 'AIR';
    h.step(1 / 20, emptyInput()); expect(h.mode).toBe('GROUND');
  });
});
describe('Web swinging', () => {
  it('anchors only to a real surface above and ahead', () => {
    const g = make(); g.p = { x: 0, y: 40, z: 0 };
    const a = g.findAnchor(0); if (!a) throw new Error('No anchor'); expect(a.y).toBeGreaterThan(45); expect(a.z).toBeLessThan(-40);
    expect(g.findAnchor(Math.PI)).toBeNull();
  });
  it('the web stays taut at a fixed length like a pendulum and builds speed', () => {
    const g = make(); g.p = { x: 0, y: 60, z: 0 }; g.v = { x: 0, y: 0, z: -5 }; g.mode = 'AIR';
    const i = { ...emptyInput(), swing: true }; g.step(1 / 60, i); expect(g.mode).toBe('SWING');
    const L = g.ropeLength; run(g, 1, i);
    if (!g.anchor) throw new Error('Anchor unexpectedly released');
    const d = Math.hypot(g.p.x - g.anchor.x, g.p.y - g.anchor.y, g.p.z - g.anchor.z); expect(d).toBeLessThanOrEqual(L + .01);
    expect(g.speed).toBeGreaterThan(40);
  });
  it('releasing while rising keeps momentum and adds lift', () => {
    const g = make(); g.p = { x: 0, y: 60, z: 0 }; g.mode = 'SWING'; g.anchor = { x: 0, y: 100, z: -40 }; g.ropeLength = 57;
    g.v = { x: 0, y: 5, z: -30 }; g.release();
    expect(g.mode).toBe('AIR'); expect(g.v.z).toBeCloseTo(-30 * FEEL.releaseBoost); expect(g.v.y).toBe(5 + FEEL.releaseLift);
  });
  it('E zips to a surface then launches upward', () => {
    const g = make(); g.p = { x: 0, y: 60, z: 0 }; g.mode = 'AIR';
    g.step(1 / 60, { ...emptyInput(), zip: true }); expect(g.mode).toBe('ZIP'); expect(g.speed).toBeGreaterThan(200);
  });
  it('Shift dives faster than free fall', () => {
    const a = make(), b = make();
    for (const g of [a, b]) { g.p = { x: 80, y: 300, z: 0 }; g.v = { x: 0, y: 0, z: 0 }; g.mode = 'AIR'; }
    run(a, .5); run(b, .5, { ...emptyInput(), dive: true }); expect(b.v.y).toBeLessThan(a.v.y - 15);
  });
});
describe('Wall running', () => {
  it('hitting a facade sticks to the wall and W runs up it', () => {
    const g = make(); g.p = { x: 0, y: 30, z: -40 }; g.v = { x: 0, y: 0, z: -30 }; g.mode = 'AIR';
    run(g, .2); expect(g.mode).toBe('WALL');
    const y = g.p.y; run(g, .5, { ...emptyInput(), forward: 1 }); expect(g.p.y).toBeGreaterThan(y + 6);
  });
  it('reaching the top vaults over the roof edge', () => {
    const g = make(); g.p = { x: 0, y: 118, z: -44 }; g.v = { x: 0, y: 0, z: -20 }; g.mode = 'AIR';
    run(g, .1); run(g, .5, { ...emptyInput(), forward: 1 });
    expect(g.p.y).toBeGreaterThan(119);
  });
});
describe('Missions', () => {
  it('the race completes after all six rings', () => {
    const g = new Game(world(), level); g.start('race'); expect(g.rings.length).toBe(6);
    for (const r of [...g.rings]) { g.p = { ...r }; g.v = { x: 0, y: 0, z: 0 }; g.mode = 'AIR'; g.step(1 / 60, emptyInput()); }
    expect(g.complete).toBe(true); expect(g.score).toBeGreaterThanOrEqual(3000);
  });
  it('F web-stuns nearby thugs', () => {
    const g = new Game(world(), level); g.start('getaway'); const e = g.enemies[0]; if (!e) throw new Error('No thug'); g.p = { x: e.x, y: e.y + 1, z: e.z };
    g.attack(true); expect(e.stun).toBe(5); expect(e.hp).toBe(2);
  });
});