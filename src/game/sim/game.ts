import { Body, Box, DistanceConstraint, GSSolver, Sphere, Vec3, World } from 'cannon-es';
import { createCity, raceRings, SPAWN, type Building, type Vec } from './city';

export const FEEL = { gravity: -24, steering: 23, launchSpeed: 27, zipSpeed: 62, dive: 34, wallSpeed: 21, maxSpeed: 90 };
export type Mission = 'roam' | 'race' | 'bomb' | 'getaway';
export type Input = { swing: boolean; zip: boolean; dive: boolean; forward: number; strafe: number; yaw: number; attack: boolean; stun: boolean };
export const emptyInput = (): Input => ({ swing: false, zip: false, dive: false, forward: 0, strafe: 0, yaw: 0, attack: false, stun: false });
export class Game {
  world = new World({ gravity: new Vec3(0, FEEL.gravity, 0) });
  player = new Body({ mass: 75, shape: new Sphere(0.65), position: new Vec3(SPAWN.x, SPAWN.y, SPAWN.z), linearDamping: 0.025, fixedRotation: true });
  buildings = createCity();
  running = false;
  paused = false;
  mission: Mission = 'roam';
  anchor: Vec | null = null;
  anchorBody: Body | null = null;
  rope: DistanceConstraint | null = null;
  ropeLength = 0;
  mode = 'PERCHED';
  elapsed = 0;
  ring = 0;
  score = 0;
  combo = 0;
  health = 100;
  enemies = [{ x: 5, z: -50, hp: 3, stun: 0 }, { x: -5, z: -54, hp: 3, stun: 0 }, { x: 0, z: -62, hp: 3, stun: 0 }];
  bomb = 0;
  complete = false;
  event = '';
  cooldown = 0;
  lastSwing = false;
  lastZip = false;
  constructor() {
    const solver = new GSSolver(); solver.iterations = 15; this.world.solver = solver;
    this.world.addBody(this.player);
    // Rooftop/wall transitions use the same box data as the rendered city.
    const ground = new Body({ mass: 0, shape: new Box(new Vec3(1000, 1, 1000)), position: new Vec3(0, -1, 0) });
    this.world.addBody(ground);
  }
  get position(): Vec { return this.player.position; }
  get speed() { return this.player.velocity.length() * 3.6; }
  start(mission: Mission = 'roam') {
    this.reset(); this.mission = mission; this.running = true;
    this.player.velocity.set(0, 8, -FEEL.launchSpeed); this.mode = 'FREEFALL';
  }
  reset() {
    this.release(); this.player.position.set(SPAWN.x, SPAWN.y, SPAWN.z);
    this.player.velocity.set(0, 0, 0); this.elapsed = 0; this.ring = 0; this.score = 0; this.combo = 0;
    this.health = 100; this.bomb = 0; this.complete = false; this.paused = false; this.running = false;
    this.mode = 'PERCHED'; this.enemies.forEach(e => { e.hp = 3; e.stun = 0; });
    this.lastSwing = false; this.lastZip = false;
  }
  target(yaw: number): Vec | null {
    const p = this.position;
    let best: Building | null = null; let distance = Infinity;
    for (const b of this.buildings) {
      const dx = b.x - p.x, dz = b.z - p.z;
      const forward = dx * Math.sin(yaw) - dz * Math.cos(yaw);
      const d = Math.hypot(dx, dz, b.h - p.y);
      if (b.h > p.y + 7 && forward > 8 && d < 140 && d < distance) { best = b; distance = d; }
    }
    return best ? { x: best.x - Math.sign(best.x - p.x) * best.w / 2, y: best.h + 1, z: best.z + Math.sign(p.z - best.z) * best.d / 2 } : null;
  }
  attach(yaw: number) {
    const target = this.target(yaw);
    if (!target) { this.event = 'No anchor in range'; return; }
    this.release(); this.anchor = target;
    this.anchorBody = new Body({ mass: 0, position: new Vec3(target.x, target.y, target.z) });
    this.world.addBody(this.anchorBody);
    this.ropeLength = this.player.position.distanceTo(this.anchorBody.position);
    this.rope = new DistanceConstraint(this.player, this.anchorBody, this.ropeLength, 1e7);
    this.world.addConstraint(this.rope); this.event = 'thwip'; this.mode = 'SWINGING';
  }
  release() {
    if (this.rope) this.world.removeConstraint(this.rope);
    if (this.anchorBody) this.world.removeBody(this.anchorBody);
    this.rope = null; this.anchor = null; this.anchorBody = null;
  }
  step(dt: number, input: Input) {
    if (!this.running || this.paused) return;
    dt = Math.min(dt, 0.05); this.elapsed += dt; this.cooldown -= dt;
    const p = this.player.position, v = this.player.velocity;
    if (input.swing && !this.lastSwing && p.y > 3) this.attach(input.yaw);
    if (!input.swing && this.lastSwing) { this.release(); this.mode = 'FREEFALL'; }
    this.lastSwing = input.swing;
    if (input.zip && !this.lastZip) {
      const target = this.target(input.yaw);
      if (target) {
        this.release(); const direction = new Vec3(target.x - p.x, target.y - p.y + 12, target.z - p.z); direction.normalize();
        v.set(direction.x * FEEL.zipSpeed, direction.y * FEEL.zipSpeed, direction.z * FEEL.zipSpeed);
        this.mode = 'POINT LAUNCH'; this.event = 'thwip'; this.combo++;
      }
    }
    this.lastZip = input.zip;
    v.x += (Math.sin(input.yaw) * input.forward + Math.cos(input.yaw) * input.strafe) * FEEL.steering * dt;
    v.z += (-Math.cos(input.yaw) * input.forward + Math.sin(input.yaw) * input.strafe) * FEEL.steering * dt;
    if (input.dive && !this.rope && p.y > 4) { v.y -= FEEL.dive * dt; this.mode = 'DIVING'; }
    if (!this.rope && !input.dive && this.mode !== 'POINT LAUNCH') this.mode = p.y < 2 ? 'STREET' : 'FREEFALL';
    if (v.length() > FEEL.maxSpeed) v.scale(FEEL.maxSpeed / v.length(), v);
    const previousY = p.y;
    this.world.step(dt);
    for (const b of this.buildings) {
      const insideX = Math.abs(p.x - b.x) < b.w / 2 + 0.7;
      const insideZ = Math.abs(p.z - b.z) < b.d / 2 + 0.7;
      if (!insideX || !insideZ || p.y > b.h + 1.6) continue;
      if (previousY >= b.h + 0.6 && v.y <= 0) { p.y = b.h + 1; v.y = input.forward > 0 ? 12 : 0; this.mode = 'ROOFTOP'; this.release(); continue; }
      const edgeX = b.w / 2 - Math.abs(p.x - b.x), edgeZ = b.d / 2 - Math.abs(p.z - b.z);
      if (edgeX < edgeZ) { p.x = b.x + Math.sign(p.x - b.x || 1) * (b.w / 2 + 0.8); v.x = 0; }
      else { p.z = b.z + Math.sign(p.z - b.z || 1) * (b.d / 2 + 0.8); v.z = 0; }
      this.release(); v.y = FEEL.wallSpeed; this.mode = 'WALL RUN';
      if (p.y > b.h - 2) { p.y = b.h + 2; v.y = 15; this.mode = 'VAULT'; this.combo++; }
    }
    if (p.y < 1.4 && input.swing && !this.rope) {
      if (this.cooldown <= 0) { this.attack(false); this.cooldown = 0.28; }
    }
    if ((input.attack || input.stun) && this.cooldown <= 0) { this.attack(input.stun); this.cooldown = 0.35; }
    this.enemies.forEach(e => {
      e.stun = Math.max(0, e.stun - dt);
      if (e.hp <= 0 || this.mission !== 'getaway' || this.complete) return;
      const dist = Math.hypot(p.x - e.x, p.z - e.z);
      if (dist < 14 && p.y < 3 && !e.stun) {
        e.x += (p.x - e.x) / Math.max(1, dist) * dt * 2; e.z += (p.z - e.z) / Math.max(1, dist) * dt * 2;
        if (dist < 2 && !input.dive) this.health = Math.max(0, this.health - dt * 5);
      }
    });
    if (this.mission === 'race' && !this.complete) {
      const ring = raceRings[this.ring];
      if (ring && Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z) < 12) {
        this.ring++; this.score += 500; this.combo++; this.event = 'ring';
        if (this.ring === raceRings.length) { this.complete = true; this.event = 'CHALLENGE COMPLETE'; }
      }
    }
    if (this.mission === 'bomb' && !this.complete) {
      const roof = this.buildings.find(b => b.x === -52 && b.z === -104);
      if (roof && Math.hypot(p.x - roof.x, p.y - roof.h - 1, p.z - roof.z) < 10) this.bomb += dt;
      if (this.bomb >= 3) { this.complete = true; this.score += 1500; this.event = 'BOMB DEFUSED'; }
    }
    if (this.mission === 'getaway' && this.enemies.every(e => e.hp <= 0)) { this.complete = true; this.event = 'STREET SECURED'; }
    if (this.health <= 0 || p.y < -10 || Math.abs(p.x) > 800 || p.z < -800 || p.z > 500) { this.event = 'Back on patrol'; this.start(this.mission); }
  }
  attack(stun: boolean) {
    for (const e of this.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - this.position.x, e.z - this.position.z) < (stun ? 22 : 5) && this.position.y < 5) {
        if (stun) { e.stun = 5; e.hp--; this.event = 'thwip'; }
        else { e.hp--; this.event = 'hit'; }
        this.combo++; this.score += 100;
      }
    }
  }
  snapshot() { return { position: { x: this.position.x, y: this.position.y, z: this.position.z }, speed: Math.round(this.speed), altitude: Math.round(this.position.y), mode: this.mode, ring: this.ring, score: this.score, combo: this.combo, elapsed: this.elapsed, health: this.health, mission: this.mission, complete: this.complete, running: this.running, paused: this.paused }; }
}