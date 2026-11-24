import { Suspense, memo, useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Object3D, PerspectiveCamera, Vector3 } from 'three';
import type { Game, Input } from '../sim/game';
import type { GameAudio } from '../audio';
import { raceRings } from '../sim/city';
import { palette } from '../palette';
import { City, Traffic } from './City';
import { Hero, type HeroHandle } from './Hero';

export type SceneProps = {
  game: Game; audio: GameAudio; input: React.RefObject<Input>;
  onSnapshot: (snapshot: ReturnType<Game['snapshot']>) => void;
};
function World({ game, audio, input, onSnapshot }: SceneProps) {
  const hero = useRef<HeroHandle>(null);
  const traffic = useRef<InstancedMesh>(null);
  const enemies = useRef<InstancedMesh>(null);
  const rings = useRef<Group>(null);
  const web = useRef<BufferGeometry>(null);
  const web2 = useRef<BufferGeometry>(null);
  const clock = useRef(0); const update = useRef(0); const ready = useRef(false);
  const dummy = useRef(new Object3D());
  const cameraPos = useRef(new Vector3(6, 99, 110));
  const cameraLook = useRef(new Vector3(0, 96, 85));
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const debug = {
      get state() { return game.snapshot(); },
      start: (mission: 'roam' | 'race' | 'bomb' | 'getaway' = 'race') => { game.start(mission); onSnapshot(game.snapshot()); },
      sim: (seconds: number) => { for (let i = 0; i < Math.floor(seconds * 60); i++) game.step(1 / 60, input.current); onSnapshot(game.snapshot()); return game.snapshot(); },
      warp: (x: number, y: number, z: number) => { game.release(); game.player.position.set(x, y, z); game.player.velocity.set(0, 0, 0); onSnapshot(game.snapshot()); },
      get audio() { return audio.meters(); },
    };
    Object.assign(window, { __game: debug });
    return () => { Reflect.deleteProperty(window, '__game'); };
  }, [game, audio, input, onSnapshot]);
  useFrame(({ camera, gl }, delta) => {
    const dt = Math.min(delta, .05); clock.current += dt;
    game.step(dt, input.current);
    const p = game.position; const v = game.player.velocity;
    if (hero.current) {
      hero.current.group.position.set(p.x, p.y - 1, p.z);
      const facing = game.running ? Math.PI - input.current.yaw : Math.PI + .18;
      hero.current.group.rotation.y = facing;
      hero.current.pose(game.mode, game.elapsed, game.speed);
      if (!ready.current) {
        const wrapper = gl.domElement.parentElement;
        if (wrapper) wrapper.dataset['sceneReady'] = '1';
        ready.current = true;
      }
    }
    const yaw = input.current.yaw;
    const distance = game.running ? 11 + Math.min(6, game.speed / 45) : 10;
    const target = new Vector3(p.x - Math.sin(yaw) * distance + (game.running ? 0 : 4), p.y + (game.running ? 5 : 4), p.z + Math.cos(yaw) * distance);
    cameraPos.current.lerp(target, 1 - Math.exp(-4.2 * dt)); camera.position.copy(cameraPos.current);
    const look = new Vector3(p.x + Math.sin(yaw) * 7, p.y + .4 + Math.max(-3, Math.min(3, v.y * .035)), p.z - Math.cos(yaw) * 7);
    cameraLook.current.lerp(look, 1 - Math.exp(-7 * dt)); camera.lookAt(cameraLook.current);
    if (camera instanceof PerspectiveCamera) {
      camera.fov += (57 + Math.min(22, game.speed / 11) - camera.fov) * (1 - Math.exp(-3 * dt)); camera.updateProjectionMatrix();
    }
    const webUpdate = (geometry: BufferGeometry | null, offset: number) => {
      if (!geometry) return;
      const anchor = game.anchor;
      const positions = geometry.getAttribute('position');
      if (!(positions instanceof BufferAttribute)) return;
      positions.setXYZ(0, p.x + offset, p.y + 1.3, p.z);
      positions.setXYZ(1, anchor?.x ?? p.x + offset, anchor?.y ?? p.y + 1.3, anchor?.z ?? p.z);
      positions.needsUpdate = true; geometry.computeBoundingSphere();
    };
    webUpdate(web.current, -.4); webUpdate(web2.current, .4);
    if (traffic.current) {
      for (let i = 0; i < 36; i++) {
        const sign = i % 2 ? 1 : -1;
        const x = (Math.floor(i / 8) - 2) * 52 + (i % 2 ? 3 : -3);
        dummy.current.position.set(x, .65, ((i * 73 + clock.current * sign * 8) % 800) - 540);
        dummy.current.scale.set(1, 1, 1); dummy.current.rotation.set(0, i % 2 ? 0 : Math.PI, 0); dummy.current.updateMatrix();
        traffic.current.setMatrixAt(i, dummy.current.matrix);
        traffic.current.setColorAt(i, new Color(i % 3 === 0 ? palette.gold : i % 3 === 1 ? palette.glassDark : palette.white));
      }
      traffic.current.instanceMatrix.needsUpdate = true;
      if (traffic.current.instanceColor) traffic.current.instanceColor.needsUpdate = true;
    }
    if (enemies.current) {
      game.enemies.forEach((e, i) => {
        dummy.current.position.set(e.x, 1, e.z); dummy.current.scale.setScalar(e.hp <= 0 || game.mission !== 'getaway' ? 0 : 1);
        dummy.current.rotation.set(0, 0, 0); dummy.current.updateMatrix(); enemies.current?.setMatrixAt(i, dummy.current.matrix);
        enemies.current?.setColorAt(i, new Color(e.stun > 0 ? palette.white : palette.red));
      });
      enemies.current.instanceMatrix.needsUpdate = true; if (enemies.current.instanceColor) enemies.current.instanceColor.needsUpdate = true;
    }
    if (rings.current) {
      rings.current.children.forEach((child, i) => {
        child.visible = game.mission === 'race' || !game.running;
        child.scale.setScalar(i < game.ring ? 0 : 1);
        child.rotation.z = clock.current * .08;
      });
    }
    if (game.event) { audio.effect(game.event); game.event = ''; }
    audio.update(game.speed, game.running && !game.paused);
    update.current += dt;
    if (update.current > .12) { onSnapshot(game.snapshot()); update.current = 0; }
  });
  const bombBuilding = game.buildings.find(b => b.x === -52 && b.z === -104);
  return <>
    <City />
    <Traffic trafficRef={traffic} />
    <Suspense fallback={null}><Hero ref={hero} /></Suspense>
    <lineSegments><bufferGeometry ref={web}><bufferAttribute attach="attributes-position" args={[new Float32Array(6), 3]} /></bufferGeometry><lineBasicMaterial color={palette.white} linewidth={2} /></lineSegments>
    <lineSegments><bufferGeometry ref={web2}><bufferAttribute attach="attributes-position" args={[new Float32Array(6), 3]} /></bufferGeometry><lineBasicMaterial color={palette.white} transparent opacity={.5} /></lineSegments>
    <group ref={rings}>{raceRings.map((ring, i) => <group key={i} position={[ring.x, ring.y, ring.z]}>
      <mesh><torusGeometry args={[8, .15, 6, 56]} /><meshStandardMaterial color={palette.gold} emissive={palette.gold} emissiveIntensity={1.2} metalness={.4} roughness={.3} /></mesh>
      <mesh><torusGeometry args={[8.5, .035, 4, 56]} /><meshBasicMaterial color={palette.gold} transparent opacity={.35} /></mesh>
    </group>)}</group>
    {bombBuilding && <group position={[bombBuilding.x, bombBuilding.h + 2, bombBuilding.z]}>
      <mesh><boxGeometry args={[1.2, .8, .9]} /><meshStandardMaterial color={palette.red} /></mesh>
      <mesh position={[0, 35, 0]}><cylinderGeometry args={[.45, .45, 70, 8]} /><meshBasicMaterial color={palette.red} transparent opacity={.18} depthWrite={false} /></mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, -.7, 0]}><torusGeometry args={[5, .12, 4, 40]} /><meshBasicMaterial color={palette.red} /></mesh>
    </group>}
    <instancedMesh ref={enemies} args={[undefined, undefined, 3]}><capsuleGeometry args={[.35, 1.1, 4, 8]} /><meshStandardMaterial color={palette.red} /></instancedMesh>
  </>;
}
export const GameScene = memo(function GameScene(props: SceneProps) {
  return <Canvas shadows dpr={[1, 1.5]} camera={{ position: [6, 99, 110], fov: 57, near: .1, far: 1200 }} gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.1 }}>
    <World {...props} />
  </Canvas>;
});