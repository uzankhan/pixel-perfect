import { forwardRef, useImperativeHandle, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Bone, Box3, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, Euler } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import carAsset from '@/assets/models/hatchback.glb.asset.json';
import npcAsset from '@/assets/models/civilian.glb.asset.json';
import type { Game } from '../sim/game';
import { palette } from '../palette';

export type StreetHandle = { update: (game: Game, time: number, dt: number) => void };
type Walker = { root: Group; bones: Map<string, { bone: Bone; q: Quaternion }>; lane: number; seed: number; y: number };

export const StreetLife = forwardRef<StreetHandle>(function StreetLife(_, ref) {
  const car = useGLTF(carAsset.url); const human = useGLTF(npcAsset.url);
  const objects = useMemo(() => {
    const cars: Group[] = [];
    for (let i = 0; i < 12; i++) {
      const model = car.scene.clone(true);
      model.traverse(o => { if (o instanceof Mesh) { o.castShadow = true; } });
      const box = new Box3().setFromObject(model); const size = box.getSize(new Vector3());
      const scale = 4.1 / Math.max(size.x, size.z); model.scale.setScalar(scale);
      model.position.set(-(box.min.x + box.max.x) / 2 * scale, -box.min.y * scale, -(box.min.z + box.max.z) / 2 * scale);
      const root = new Group(); root.add(model); cars.push(root);
    }
    const pedestrians: Walker[] = [];
    for (let i = 0; i < 15; i++) {
      const model = clone(human.scene); const bones = new Map<string, { bone: Bone; q: Quaternion }>();
      const material = new MeshStandardMaterial({ color: i >= 12 ? palette.glassDark : [palette.concrete, palette.white, palette.glass, palette.brick][i % 4], roughness: .85 });
      model.traverse(o => {
        if (o instanceof Bone) bones.set(o.name, { bone: o, q: o.quaternion.clone() });
        if (o instanceof Mesh) { o.material = material; o.castShadow = true; }
      });
      const box = new Box3().setFromObject(model); const scale = 1.75 / (box.max.y - box.min.y);
      model.scale.setScalar(scale); model.position.y = -box.min.y * scale;
      const root = new Group(); root.add(model); pedestrians.push({ root, bones, lane: i % 2, seed: i * 37.6, y: 0 });
    }
    return { cars, pedestrians };
  }, [car.scene, human.scene]);
  const q = useMemo(() => new Quaternion(), []); const euler = useMemo(() => new Euler(), []);
  useImperativeHandle(ref, () => ({ update(game, time, dt) {
    objects.cars.forEach((root, i) => {
      const path = game.level.roads[i % game.level.roads.length];
      if (!path?.length) return;
      const pos = samplePath(path, (time * (8 + i % 4) + i * 86), i % 2 === 0);
      root.position.x = pos.x + Math.cos(pos.yaw) * (i % 2 ? -2 : 2);
      root.position.z = pos.z + Math.sin(pos.yaw) * (i % 2 ? -2 : 2);
      root.rotation.y = pos.yaw;
      // Ground queries distributed across frames, rather than raycasting every car every frame.
      if (Math.floor(time * 10) % 12 === i) root.position.y = game.ground(root.position.x, root.position.z, 70) + .12;
      root.visible = Math.hypot(root.position.x - game.p.x, root.position.z - game.p.z) < 750;
    });
    objects.pedestrians.forEach((walker, i) => {
      const enemy = i >= 12 ? game.enemies[i - 12] : null;
      let x = 0, z = 0, yaw = 0, walk = false;
      if (i >= 12) {
        walker.root.visible = game.mission === 'getaway' && !!enemy && enemy.hp > 0;
        if (!enemy) return;
        x = enemy.x; z = enemy.z; walker.y = enemy.y;
        yaw = Math.atan2(game.p.x - x, game.p.z - z); walk = enemy.stun <= 0;
      } else {
        const path = game.level.roads[walker.lane % game.level.roads.length]; if (!path) return;
        const pos = samplePath(path, time * 1.3 + walker.seed, i % 2 === 0);
        x = pos.x + Math.cos(pos.yaw) * 7; z = pos.z + Math.sin(pos.yaw) * 7; yaw = pos.yaw; walk = true;
        if (Math.floor(time * 10) % 12 === i) walker.y = game.ground(x, z, 65);
        walker.root.visible = Math.hypot(x - game.p.x, z - game.p.z) < 500;
      }
      walker.root.position.set(x, walker.y, z); walker.root.rotation.y = yaw;
      const gait = walk ? Math.sin(time * 7 + i) * .42 : 0;
      const set = (name: string, rx: number, rz: number) => {
        const b = walker.bones.get(name); if (!b) return;
        euler.set(rx, 0, rz); q.setFromEuler(euler); b.bone.quaternion.copy(b.q).multiply(q);
      };
      set('upperarm_l', -gait, 1.4); set('upperarm_r', gait, -1.4);
      set('thigh_l', gait, 0); set('thigh_r', -gait, 0);
      set('calf_l', Math.max(0, -gait) * 1.2, 0); set('calf_r', Math.max(0, gait) * 1.2, 0);
    });
  } }), [objects, q, euler]);
  return <group>{objects.cars.map((o, i) => <primitive key={`car${i}`} object={o} />)}{objects.pedestrians.map((o, i) => <primitive key={`npc${i}`} object={o.root} />)}</group>;
});

function samplePath(path: [number, number][], distance: number, reverse: boolean) {
  let total = 0;
  const lengths: number[] = [];
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i]; if (!a || !b) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); lengths.push(l); total += l; }
  let d = ((distance % Math.max(1, total)) + total) % Math.max(1, total);
  if (reverse) d = total - d;
  for (let i = 0; i < lengths.length; i++) {
    const l = lengths[i] ?? 0, a = path[i], b = path[i + 1]; if (!a || !b) continue;
    if (d > l) { d -= l; continue; }
    const f = d / Math.max(.01, l); return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) + (reverse ? Math.PI : 0) };
  }
  const a = path[0] ?? [0, 0]; return { x: a[0], z: a[1], yaw: 0 };
}