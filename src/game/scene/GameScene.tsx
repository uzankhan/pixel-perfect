import { Suspense, memo, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Group, PerspectiveCamera, Vector3 } from 'three';
import type { Game, Input } from '../sim/game';
import type { WorldQuery } from '../sim/world';
import type { GameAudio } from '../audio';
import { KARACHI } from '../sim/levels';
import { palette } from '../palette';
import { City } from './City';
import { Hero, type HeroHandle } from './Hero';
import { StreetLife, type StreetHandle } from './StreetLife';
import { KarachiTiles, type CityStatus } from './KarachiTiles';

export type SceneProps = {
  game: Game; audio: GameAudio; input: React.RefObject<Input>;
  practice: boolean; quality: 'balanced' | 'high';
  onSnapshot: (snapshot: ReturnType<Game['snapshot']>) => void;
  onCityReady: (query: WorldQuery) => void;
  onCityStatus: (status: CityStatus) => void;
  onAttribution: (text: string) => void;
};
function World({ game, audio, input, onSnapshot, practice, quality, onCityReady, onCityStatus, onAttribution }: SceneProps) {
  const hero = useRef<HeroHandle>(null); const street = useRef<StreetHandle>(null);
  const rings = useRef<Group>(null); const bomb = useRef<Group>(null);
  const web = useRef<BufferGeometry>(null); const web2 = useRef<BufferGeometry>(null);
  const clock = useRef(0), accumulator = useRef(0), hudClock = useRef(0), ready = useRef(false);
  const cameraPos = useRef(new Vector3(7, 100, 120));
  const lookPos = useRef(new Vector3(0, 93, 105));
  const scratch = useMemo(() => ({ target: new Vector3(), look: new Vector3(), start: new Vector3(), end: new Vector3() }), []);
  const worldKey = useRef(game.world);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    Object.assign(window, { __game: {
      get state() { return game.snapshot(); },
      start: (mission: 'roam' | 'race' | 'bomb' | 'getaway' = 'race') => { game.start(mission); onSnapshot(game.snapshot()); },
      sim: (seconds: number) => { for (let i = 0; i < Math.floor(seconds * 60); i++) game.step(1 / 60, input.current); onSnapshot(game.snapshot()); return game.snapshot(); },
      warp: (x: number, y: number, z: number) => { game.anchor = null; game.p = { x, y, z }; game.v = { x: 0, y: 0, z: 0 }; game.mode = 'AIR'; onSnapshot(game.snapshot()); },
      get audio() { return audio.meters(); },
    } });
    return () => { Reflect.deleteProperty(window, '__game'); };
  }, [game, audio, input, onSnapshot]);
  useFrame(({ camera, gl }, delta) => {
    const dt = Math.min(delta, .1); clock.current += dt;
    accumulator.current = Math.min(.1, accumulator.current + dt);
    while (accumulator.current >= 1 / 60) { game.step(1 / 60, input.current); accumulator.current -= 1 / 60; }
    const p = game.p, v = game.v;
    if (hero.current) {
      const g = hero.current.group;
      g.position.set(p.x, p.y - .7, p.z);
      if (game.wallNormal && game.mode === 'WALL') g.rotation.y = Math.atan2(-game.wallNormal.x, -game.wallNormal.z);
      else if (Math.hypot(v.x, v.z) > 2) {
        const desired = Math.atan2(v.x, v.z);
        const diff = Math.atan2(Math.sin(desired - g.rotation.y), Math.cos(desired - g.rotation.y));
        g.rotation.y += diff * (1 - Math.exp(-9 * dt));
      } else if (!game.running) g.rotation.y = Math.PI + .2;
      hero.current.pose(game.mode, game.elapsed, game.speed, dt, game.hand, game.trick);
      if (!ready.current) {
        if (gl.domElement.parentElement) gl.domElement.parentElement.dataset['sceneReady'] = '1';
        ready.current = true;
      }
    }
    const yaw = input.current.yaw, pitch = input.current.pitch;
    const distance = game.running ? 7.5 + Math.min(6, game.speed / 40) : 7.5;
    scratch.target.set(p.x - Math.sin(yaw) * Math.cos(pitch) * distance + (game.running ? 0 : 3), p.y + Math.sin(pitch) * distance + 2.4, p.z + Math.cos(yaw) * Math.cos(pitch) * distance);
    const cameraDir = { x: scratch.target.x - p.x, y: scratch.target.y - p.y - 1.2, z: scratch.target.z - p.z };
    const obstruction = game.world.ray({ x: p.x, y: p.y + 1.2, z: p.z }, cameraDir, Math.hypot(cameraDir.x, cameraDir.y, cameraDir.z));
    if (obstruction) scratch.target.set(obstruction.point.x - cameraDir.x * .1, obstruction.point.y - cameraDir.y * .1, obstruction.point.z - cameraDir.z * .1);
    scratch.look.set(p.x, p.y + 1.2, p.z);
    if (worldKey.current !== game.world) { worldKey.current = game.world; cameraPos.current.copy(scratch.target); lookPos.current.copy(scratch.look); }
    cameraPos.current.lerp(scratch.target, 1 - Math.exp(-6 * dt)); camera.position.copy(cameraPos.current);
    lookPos.current.lerp(scratch.look, 1 - Math.exp(-10 * dt)); camera.lookAt(lookPos.current);
    if (camera instanceof PerspectiveCamera) {
      const fov = 55 + Math.min(22, game.speed / 12);
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-3 * dt)); camera.updateProjectionMatrix();
    }
    const updateWeb = (geometry: BufferGeometry | null, offset: number, second: boolean) => {
      if (!geometry) return;
      const a = game.anchor ?? game.zipTarget;
      const pos = geometry.getAttribute('position'); if (!(pos instanceof BufferAttribute)) return;
      const active = !!a && (!second || game.mode === 'ZIP');
      const sx = p.x + offset, sy = p.y + 1.2, sz = p.z;
      pos.setXYZ(0, sx, sy, sz); pos.setXYZ(1, active && a ? a.x : sx, active && a ? a.y : sy, active && a ? a.z : sz);
      pos.needsUpdate = true; geometry.computeBoundingSphere();
    };
    updateWeb(web.current, game.hand ? .35 : -.35, false); updateWeb(web2.current, -.35, true);
    street.current?.update(game, clock.current, dt);
    rings.current?.children.forEach((child, i) => {
      const ring = game.rings[i]; child.visible = game.running && game.mission === 'race' && i >= game.ring && !!ring;
      if (ring) child.position.set(ring.x, ring.y, ring.z);
    });
    if (bomb.current) { bomb.current.visible = game.mission === 'bomb' && game.running && !game.complete; bomb.current.position.set(game.bomb.x, game.bomb.y + 1, game.bomb.z); }
    for (const event of game.events.splice(0)) audio.effect(event);
    audio.update(game.speed, game.running && !game.paused);
    hudClock.current += dt; if (hudClock.current > .1) { onSnapshot(game.snapshot()); hudClock.current = 0; }
  });
  return <>
    {practice ? <City /> : <>
      <color attach="background" args={[palette.sky]} /><fog attach="fog" args={[palette.fog, 600, 2800]} />
      <hemisphereLight args={[palette.ambient, palette.roof, 2]} />
      <directionalLight color={palette.sunlight} intensity={2.5} position={[-200, 400, -100]} />
      <Environment resolution={64}><Lightformer intensity={2} color={palette.sunlight} position={[0, 30, 0]} rotation-x={Math.PI / 2} scale={50} /></Environment>
      <KarachiTiles quality={quality} onReady={onCityReady} onStatus={onCityStatus} onAttribution={onAttribution} />
    </>}
    <Suspense fallback={null}><Hero ref={hero} /></Suspense>
    {(practice || game.level === KARACHI) && <Suspense fallback={null}><StreetLife ref={street} /></Suspense>}
    <lineSegments><bufferGeometry ref={web}><bufferAttribute attach="attributes-position" args={[new Float32Array(6), 3]} /></bufferGeometry><lineBasicMaterial color={palette.white} /></lineSegments>
    <lineSegments><bufferGeometry ref={web2}><bufferAttribute attach="attributes-position" args={[new Float32Array(6), 3]} /></bufferGeometry><lineBasicMaterial color={palette.white} /></lineSegments>
    <group ref={rings}>{Array.from({ length: 6 }, (_, i) => <group key={i} visible={false}><mesh><torusGeometry args={[10, .16, 6, 48]} /><meshStandardMaterial color={palette.gold} emissive={palette.gold} emissiveIntensity={1} /></mesh><mesh><torusGeometry args={[10.6, .025, 4, 48]} /><meshBasicMaterial color={palette.gold} transparent opacity={.5} /></mesh></group>)}</group>
    <group ref={bomb} visible={false}><mesh><boxGeometry args={[1.2, .8, .9]} /><meshStandardMaterial color={palette.red} /></mesh><mesh position={[0, 35, 0]}><cylinderGeometry args={[.35, .35, 70, 8]} /><meshBasicMaterial color={palette.red} transparent opacity={.2} depthWrite={false} /></mesh></group>
  </>;
}
export const GameScene = memo(function GameScene(props: SceneProps) {
  return <Canvas shadows={props.quality === 'high'} dpr={props.quality === 'high' ? [1, 1.5] : [1, 1]} camera={{ position: [7, 100, 120], fov: 55, near: .2, far: 5000 }} gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.25 }}><World {...props} /></Canvas>;
});
