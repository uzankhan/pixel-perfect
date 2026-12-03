import { dot, len, norm, v3, type Hit, type Vec, type WorldQuery } from './world';
import type { Level } from './levels';

/** Tunable feel. Units: metres, seconds. */
export const FEEL = {
  gravity: 27, runSpeed: 15, jump: 13, airControl: 10, drag: 0.04,
  swingPump: 16, reel: 0.12, releaseLift: 7, releaseBoost: 1.1,
  zipSpeed: 58, zipLaunch: 30, dive: 42, wallRun: 17, wallJump: 18,
  maxSpeed: 95, ropeMax: 140, rollSpeed: 26, radius: 0.7,
};
export type Mission = 'roam' | 'race' | 'bomb' | 'getaway';
export type Mode = 'PERCHED' | 'GROUND' | 'AIR' | 'DIVE' | 'SWING' | 'ZIP' | 'WALL' | 'ROLL';
export type Input = { swing: boolean; zip: boolean; dive: boolean; trick: boolean; attack: boolean; stun: boolean; forward: number; strafe: number; yaw: number; pitch: number };
export const emptyInput = (): Input => ({ swing: false, zip: false, dive: false, trick: false, attack: false, stun: false, forward: 0, strafe: 0, yaw: 0, pitch: 0.25 });
type Enemy = { x: number; y: number; z: number; hp: number; stun: number };

export class Game {
  p: Vec = v3(); v: Vec = v3();
  mode: Mode = 'PERCHED';
  anchor: Vec | null = null; ropeLength = 0; hand = 0;
  zipTarget: Vec | null = null;
  wallNormal: Vec | null = null;
  trick = 0; roll = 0; airTime = 0; lastLand = 0;
  running = false; paused = false; mission: Mission = 'roam';
  elapsed = 0; score = 0; combo = 0; health = 100;
  ring = 0; rings: Vec[] = []; bomb: Vec = v3(); bombTime = 0; complete = false;
  enemies: Enemy[] = []; events: string[] = []; cooldown = 0; spawnY = 0;
  prev = emptyInput();
  constructor(public world: WorldQuery, public level: Level) { this.reset(); }

  get speed() { return Math.round(len(this.v) * 3.6); }
  ground(x: number, z: number, from = 900): number { return this.world.ray(v3(x, from, z), v3(0, -1, 0), from + 200)?.point.y ?? 0; }
  setWorld(world: WorldQuery, level: Level) { this.world = world; this.level = level; this.reset(); }
  reset() {
    const s = this.level.spawn; this.spawnY = this.ground(s.x, s.z) + FEEL.radius;
    this.p = v3(s.x, this.spawnY, s.z); this.v = v3(); this.mode = 'PERCHED';
    this.anchor = null; this.zipTarget = null; this.wallNormal = null;
    Object.assign(this, { elapsed: 0, score: 0, combo: 0, health: 100, ring: 0, bombTime: 0, complete: false, running: false, paused: false, trick: 0, roll: 0 });
    this.prev = emptyInput();
  }
  start(mission: Mission = 'roam') {
    this.reset(); this.mission = mission; this.running = true;
    this.rings = this.level.rings.map(r => v3(r.x, this.ground(r.x, r.z, 400) + r.above, r.z));
    this.bomb = v3(this.level.bomb.x, this.ground(this.level.bomb.x, this.level.bomb.z), this.level.bomb.z);
    this.enemies = this.level.thugs.map(t => ({ x: t.x, y: this.ground(t.x, t.z, 60), z: t.z, hp: 3, stun: 0 }));
    // Dive off the perch to start.
    this.v = v3(Math.sin(this.prev.yaw) * 20, 13, -Math.cos(this.prev.yaw) * 20); this.mode = 'AIR';
  }
  emit(e: string) { this.events.push(e); }

  /** Search for a web anchor up and ahead, like real web-shooters need a surface. */
  findAnchor(yaw: number): Vec | null {
    let best: Hit | null = null; let bestScore = -Infinity;
    for (const elev of [0.95, 0.75, 1.2, 0.55]) {
      for (const off of [0, -0.35, 0.35, -0.7, 0.7]) {
        const a = yaw + off;
        const dir = v3(Math.sin(a) * Math.cos(elev), Math.sin(elev), -Math.cos(a) * Math.cos(elev));
        const hit = this.world.ray(this.p, dir, FEEL.ropeMax);
        if (!hit || hit.point.y < this.p.y + 5 || hit.distance < 9) continue;
        const score = -Math.abs(off) * 30 - Math.abs(hit.distance - 55) * .3 + (hit.point.y - this.p.y) * .2;
        if (score > bestScore) { bestScore = score; best = hit; }
      }
      if (best) break;
    }
    return best ? best.point : null;
  }
  attach(yaw: number) {
    const a = this.findAnchor(yaw);
    if (!a) { this.emit('miss'); return false; }
    this.anchor = a; this.ropeLength = len(sub(this.p, a)); this.hand = 1 - this.hand;
    this.mode = 'SWING'; this.emit('thwip'); return true;
  }
  release() {
    if (this.mode !== 'SWING') return;
    this.anchor = null; this.mode = 'AIR';
    if (this.v.y > -4) { this.v.x *= FEEL.releaseBoost; this.v.z *= FEEL.releaseBoost; this.v.y += FEEL.releaseLift; this.trick = 1; this.combo++; this.score += 25; }
  }

  step(dtRaw: number, input: Input) {
    if (!this.running || this.paused) { this.prev = { ...input }; return; }
    const dt = Math.min(dtRaw, 0.05); this.elapsed += dt; this.cooldown -= dt;
    const press = (k: 'swing' | 'zip' | 'trick' | 'dive') => input[k] && !this.prev[k];
    const fwd = v3(Math.sin(input.yaw), 0, -Math.cos(input.yaw));
    const right = v3(Math.cos(input.yaw), 0, Math.sin(input.yaw));
    const wish = v3(fwd.x * input.forward + right.x * input.strafe, 0, fwd.z * input.forward + right.z * input.strafe);
    const wl = Math.hypot(wish.x, wish.z); if (wl > 1) { wish.x /= wl; wish.z /= wl; }
    const p = this.p, v = this.v;
    if (press('dive') && this.mode === 'GROUND') { this.mode = 'ROLL'; this.roll = .55; v.x = (wish.x || fwd.x) * FEEL.rollSpeed; v.z = (wish.z || fwd.z) * FEEL.rollSpeed; }
    this.trick = Math.max(0, this.trick - dt * 1.6);
    if (press('trick') && (this.mode === 'AIR' || this.mode === 'DIVE')) { this.trick = 1; this.combo++; this.score += 50; this.emit('trick'); }

    // Web actions
    if (press('zip')) {
      const t = this.findAnchor(input.yaw);
      if (t) { this.anchor = null; this.zipTarget = t; this.mode = 'ZIP'; this.emit('thwip'); }
    }
    if (press('swing')) {
      if (this.mode === 'GROUND' || this.mode === 'PERCHED' || this.mode === 'ROLL') { v.y = FEEL.jump; this.mode = 'AIR'; this.airTime = 0; this.emit('jump'); }
      else if (this.mode === 'WALL' && this.wallNormal) {
        const n = this.wallNormal; v.x = n.x * FEEL.wallJump + wish.x * 6; v.z = n.z * FEEL.wallJump + wish.z * 6; v.y = 11;
        this.mode = 'AIR'; this.wallNormal = null; this.trick = 1; this.emit('jump');
      } else if (this.mode === 'AIR' || this.mode === 'DIVE') this.attach(input.yaw);
    }
    // Hold swing after a jump to fire the web automatically at the apex.
    if (input.swing && this.mode === 'AIR' && this.airTime > 0.25 && v.y < 2 && !this.anchor && this.cooldown <= 0) { if (!this.attach(input.yaw)) this.cooldown = 0.4; }
    if (!input.swing && this.mode === 'SWING') this.release();

    // Integrate by mode
    const old = { ...p };
    switch (this.mode) {
      case 'PERCHED': break;
      case 'GROUND': case 'ROLL': {
        const k = 1 - Math.exp(-(this.mode === 'ROLL' ? 2 : 10) * dt);
        const sp = this.mode === 'ROLL' ? FEEL.rollSpeed : FEEL.runSpeed;
        if (this.mode !== 'ROLL' || wl > 0) { v.x += (wish.x * sp - v.x) * k; v.z += (wish.z * sp - v.z) * k; }
        if (this.mode === 'ROLL') { this.roll -= dt; if (this.roll <= 0) this.mode = 'GROUND'; }
        const g = this.world.ray(v3(p.x, p.y + 1, p.z), v3(0, -1, 0), 2.6);
        if (g) { p.y = g.point.y + FEEL.radius; v.y = 0; } else { this.mode = 'AIR'; this.airTime = 0; }
        break;
      }
      case 'AIR': case 'DIVE': {
        this.airTime += dt;
        this.mode = input.dive ? 'DIVE' : 'AIR';
        v.x += wish.x * FEEL.airControl * dt; v.z += wish.z * FEEL.airControl * dt;
        v.y -= FEEL.gravity * dt;
        if (input.dive) { v.y -= FEEL.dive * dt; v.x += fwd.x * 6 * dt; v.z += fwd.z * 6 * dt; }
        break;
      }
      case 'SWING': {
        const a = this.anchor; if (!a) { this.mode = 'AIR'; break; }
        v.y -= FEEL.gravity * dt;
        v.x += wish.x * FEEL.swingPump * dt; v.z += wish.z * FEEL.swingPump * dt;
        if (input.dive) v.y -= FEEL.dive * .5 * dt;
        // Reel in when below the anchor: shorter rope = faster arc (angular momentum).
        if (p.y < a.y - 6 && input.forward > 0) this.ropeLength = Math.max(10, this.ropeLength - this.ropeLength * FEEL.reel * dt);
        break;
      }
      case 'ZIP': {
        const t = this.zipTarget; if (!t) { this.mode = 'AIR'; break; }
        const d = sub(t, p); const dist = len(d); const n = norm(d);
        v.x = n.x * FEEL.zipSpeed; v.y = n.y * FEEL.zipSpeed; v.z = n.z * FEEL.zipSpeed;
        if (dist < 5) { this.zipTarget = null; v.x = fwd.x * FEEL.zipLaunch; v.z = fwd.z * FEEL.zipLaunch; v.y = 22; this.mode = 'AIR'; this.airTime = 0; this.trick = 1; this.combo++; this.score += 75; this.emit('launch'); }
        break;
      }
      case 'WALL': {
        const n = this.wallNormal; if (!n) { this.mode = 'AIR'; break; }
        const tangent = v3(-n.z, 0, n.x);
        const side = dot(right, tangent) >= 0 ? input.strafe : -input.strafe;
        const climb = input.forward > 0 ? FEEL.wallRun : input.forward < 0 ? -FEEL.wallRun * .6 : -2;
        v.x = tangent.x * side * FEEL.wallRun * .7 - n.x * 2; v.z = tangent.z * side * FEEL.wallRun * .7 - n.z * 2; v.y = climb;
        const probe = this.world.ray(v3(p.x, p.y + .9, p.z), v3(-n.x, 0, -n.z), 2.4);
        if (!probe) { v.y = 13; v.x = -n.x * 9 + fwd.x * 4; v.z = -n.z * 9 + fwd.z * 4; this.mode = 'AIR'; this.wallNormal = null; this.trick = 1; this.combo++; this.score += 40; this.emit('vault'); }
        break;
      }
    }
    if (this.mode === 'AIR' || this.mode === 'DIVE' || this.mode === 'SWING') {
      const dr = Math.exp(-FEEL.drag * dt); v.x *= dr; v.z *= dr;
    }
    const s = len(v); if (s > FEEL.maxSpeed) { v.x *= FEEL.maxSpeed / s; v.y *= FEEL.maxSpeed / s; v.z *= FEEL.maxSpeed / s; }
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;

    // Rope constraint: a taut, inextensible web (true pendulum).
    if (this.mode === 'SWING' && this.anchor) {
      const a = this.anchor; const d = sub(p, a); const l = len(d);
      if (l > this.ropeLength) {
        const n = norm(d); p.x = a.x + n.x * this.ropeLength; p.y = a.y + n.y * this.ropeLength; p.z = a.z + n.z * this.ropeLength;
        const vr = dot(v, n); if (vr > 0) { v.x -= n.x * vr; v.y -= n.y * vr; v.z -= n.z * vr; }
      }
      if (p.y > a.y - 1.5) this.release();
    }

    // Swept collision against the world.
    if (this.mode !== 'PERCHED') {
      const move = sub(p, old); const ml = len(move);
      if (ml > 1e-4) {
        const hit = this.world.ray(old, move, ml + FEEL.radius);
        if (hit) this.collide(hit, old, dt);
      }
    }

    this.combat(input, dt);
    this.missions(dt);
    if (p.y < this.spawnY - 400 || Math.hypot(p.x, p.z) > 2500 || this.health <= 0) { this.emit('respawn'); const m = this.mission; this.start(m); }
    this.prev = { ...input };
  }

  collide(hit: Hit, old: Vec, _dt: number) {
    const p = this.p, v = this.v, n = hit.normal;
    if (n.y > 0.6) {
      p.x = hit.point.x; p.z = hit.point.z; p.y = hit.point.y + FEEL.radius;
      if (this.mode === 'SWING') this.anchor = null;
      const fall = -v.y;
      if (fall > 26) { this.mode = 'ROLL'; this.roll = .55; this.emit('land'); } else { this.mode = 'GROUND'; if (fall > 8) this.emit('land'); }
      v.y = 0; this.zipTarget = null;
    } else if (n.y < -0.6) {
      p.y = hit.point.y - FEEL.radius - .05; v.y = Math.min(0, v.y);
    } else {
      const flat = norm(v3(n.x, 0, n.z));
      p.x = hit.point.x + flat.x * FEEL.radius; p.z = hit.point.z + flat.z * FEEL.radius; p.y = Math.max(old.y, hit.point.y);
      this.anchor = null; this.zipTarget = null;
      if (this.mode !== 'GROUND' || len(v) > 6) { this.mode = 'WALL'; this.wallNormal = flat; v.x = 0; v.z = 0; v.y = Math.max(v.y, 4); this.emit('wall'); }
      else { const vn = dot(v, flat); v.x -= flat.x * vn; v.z -= flat.z * vn; }
    }
  }

  combat(input: Input, dt: number) {
    for (const e of this.enemies) {
      e.stun = Math.max(0, e.stun - dt);
      if (e.hp <= 0 || this.mission !== 'getaway' || this.complete) continue;
      const dx = this.p.x - e.x, dz = this.p.z - e.z, d = Math.hypot(dx, dz);
      if (d < 18 && Math.abs(this.p.y - e.y) < 4 && !e.stun) {
        e.x += dx / Math.max(1, d) * dt * 2.5; e.z += dz / Math.max(1, d) * dt * 2.5;
        if (d < 2 && this.mode !== 'ROLL') this.health = Math.max(0, this.health - dt * 6);
      }
    }
    if ((input.attack || input.stun) && this.cooldown <= 0) { this.attack(input.stun); this.cooldown = .35; }
  }
  attack(stun: boolean) {
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - this.p.x, e.z - this.p.z);
      if (d < (stun ? 22 : 4.5) && Math.abs(this.p.y - e.y) < 6) {
        e.hp--; if (stun) e.stun = 5; this.combo++; this.score += 100; hitAny = true;
      }
    }
    this.emit(stun ? 'thwip' : hitAny ? 'hit' : 'whoosh');
  }
  missions(dt: number) {
    if (this.complete) return;
    if (this.mission === 'race') {
      const r = this.rings[this.ring];
      if (r && len(sub(this.p, r)) < 13) { this.ring++; this.score += 500; this.combo++; this.emit('ring'); if (this.ring === this.rings.length) { this.complete = true; this.emit('complete'); } }
    } else if (this.mission === 'bomb') {
      if (Math.hypot(this.p.x - this.bomb.x, this.p.z - this.bomb.z) < 12 && Math.abs(this.p.y - this.bomb.y) < 6) this.bombTime += dt;
      if (this.bombTime >= 3) { this.complete = true; this.score += 1500; this.emit('complete'); }
    } else if (this.mission === 'getaway' && this.enemies.length && this.enemies.every(e => e.hp <= 0)) { this.complete = true; this.score += 1000; this.emit('complete'); }
  }
  snapshot() {
    return { position: { ...this.p }, speed: this.speed, altitude: Math.round(this.p.y), mode: this.mode, ring: this.ring, rings: this.rings.length, score: this.score, combo: this.combo, elapsed: this.elapsed, health: this.health, mission: this.mission, complete: this.complete, running: this.running, paused: this.paused, bombTime: this.bombTime };
  }
}
function sub(a: Vec, b: Vec): Vec { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }