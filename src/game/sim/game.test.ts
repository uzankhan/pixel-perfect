import { describe, expect, it } from 'vitest';
import { Game, emptyInput } from './game';
import { raceRings } from './city';

describe('Web traversal', () => {
  it('attaches a white-web anchor to a building above and ahead', () => {
    const game = new Game(); game.start(); game.attach(0);
    expect(game.anchor).not.toBeNull();
    if (!game.anchor) throw new Error('Missing anchor');
    expect(game.anchor.y).toBeGreaterThan(game.position.y);
    expect(game.anchor.z).toBeLessThan(game.position.z);
    expect(game.rope).not.toBeNull();
  });
  it('uses a pendulum constraint while gravity builds momentum', () => {
    const game = new Game(); game.start(); const input = { ...emptyInput(), swing: true };
    game.step(1 / 60, input); const length = game.ropeLength;
    for (let i = 0; i < 40; i++) game.step(1 / 60, input);
    if (!game.anchorBody) throw new Error('Anchor detached');
    expect(Math.abs(game.player.position.distanceTo(game.anchorBody.position) - length)).toBeLessThan(1);
    expect(game.speed).toBeGreaterThan(20);
  });
  it('preserves momentum when releasing the web', () => {
    const game = new Game(); game.start(); game.attach(0);
    game.player.velocity.set(10, 13, -35); game.release();
    expect(game.player.velocity.x).toBe(10); expect(game.player.velocity.y).toBe(13); expect(game.player.velocity.z).toBe(-35);
    expect(game.rope).toBeNull();
  });
  it('E triggers a rapid forward and upward point launch', () => {
    const game = new Game(); game.start(); game.step(1 / 60, { ...emptyInput(), zip: true });
    expect(game.speed).toBeGreaterThan(180); expect(game.player.velocity.y).toBeGreaterThan(0);
    expect(game.mode).toBe('POINT LAUNCH');
  });
  it('Shift accelerates an airborne dive', () => {
    const game = new Game(); game.start(); game.player.velocity.set(0, 0, 0);
    game.step(.05, { ...emptyInput(), dive: true });
    expect(game.player.velocity.y).toBeLessThan(-2); expect(game.mode).toBe('DIVING');
  });
  it('building contact transitions into a vertical wall run', () => {
    const game = new Game(); game.start(); const b = game.buildings[0];
    if (!b) throw new Error('City is empty');
    game.player.position.set(b.x + b.w / 2 - .1, 10, b.z); game.player.velocity.set(-5, 0, 0);
    game.step(1 / 60, emptyInput());
    expect(game.mode).toBe('WALL RUN'); expect(game.player.velocity.y).toBeGreaterThan(15);
    expect(game.position.x).toBeGreaterThan(b.x + b.w / 2);
  });
  it('camera-relative right steering rotates with camera heading', () => {
    const game = new Game(); game.start(); game.player.velocity.set(0, 0, 0);
    game.step(.05, { ...emptyInput(), yaw: Math.PI / 2, strafe: 1 });
    expect(game.player.velocity.z).toBeGreaterThan(.5); expect(Math.abs(game.player.velocity.x)).toBeLessThan(.001);
  });
});
describe('City challenges', () => {
  it('passing every aerial ring completes the race', () => {
    const game = new Game(); game.start('race');
    for (const ring of raceRings) {
      game.player.position.set(ring.x, ring.y, ring.z); game.player.velocity.set(0, 0, 0); game.step(1 / 60, emptyInput());
    }
    expect(game.ring).toBe(6); expect(game.complete).toBe(true); expect(game.score).toBe(3000);
  });
  it('web-stun wraps nearby enemies and starts a combo', () => {
    const game = new Game(); game.start('getaway'); game.player.position.set(0, 1, -50); game.attack(true);
    expect(game.enemies[0]?.stun).toBe(5); expect(game.enemies[0]?.hp).toBe(2); expect(game.combo).toBe(3);
  });
  it('staying near the target rooftop for three seconds defuses the bomb', () => {
    const game = new Game(); game.start('bomb'); const b = game.buildings.find(x => x.x === -52 && x.z === -104);
    if (!b) throw new Error('Bomb rooftop is missing');
    for (let i = 0; i < 190; i++) {
      game.player.position.set(b.x, b.h + 1, b.z); game.player.velocity.set(0, 0, 0); game.step(1 / 60, emptyInput());
    }
    expect(game.complete).toBe(true); expect(game.score).toBe(1500);
  });
});