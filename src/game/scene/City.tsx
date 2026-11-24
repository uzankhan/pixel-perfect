import { useLayoutEffect, useMemo, useRef } from 'react';
import { Environment, Lightformer, Sky } from '@react-three/drei';
import { InstancedMesh, Object3D } from 'three';
import { palette } from '../palette';
import { createCity, type Building } from '../sim/city';
import { facadeTexture, roadTexture } from './textures';

function BuildingBatch({ buildings, type }: { buildings: Building[]; type: number }) {
  const walls = useRef<InstancedMesh>(null); const roofs = useRef<InstancedMesh>(null); const crowns = useRef<InstancedMesh>(null);
  const texture = useMemo(() => facadeTexture(type), [type]);
  useLayoutEffect(() => {
    const dummy = new Object3D();
    buildings.forEach((b, i) => {
      dummy.position.set(b.x, b.h / 2, b.z); dummy.scale.set(b.w, b.h, b.d); dummy.updateMatrix(); walls.current?.setMatrixAt(i, dummy.matrix);
      dummy.position.y = b.h + .6; dummy.scale.set(b.w + .4, 1.2, b.d + .4); dummy.updateMatrix(); roofs.current?.setMatrixAt(i, dummy.matrix);
      dummy.position.y = b.h + 3; dummy.scale.set(b.w * .48, 5, b.d * .5); dummy.updateMatrix(); crowns.current?.setMatrixAt(i, dummy.matrix);
    });
    if (walls.current) walls.current.instanceMatrix.needsUpdate = true;
    if (roofs.current) roofs.current.instanceMatrix.needsUpdate = true;
    if (crowns.current) crowns.current.instanceMatrix.needsUpdate = true;
  }, [buildings]);
  return <>
    <instancedMesh ref={walls} args={[undefined, undefined, buildings.length]} castShadow receiveShadow>
      <boxGeometry /><meshStandardMaterial map={texture} color={type === 3 ? palette.brick : palette.glass} metalness={type === 3 ? .05 : .52} roughness={type === 3 ? .8 : .26} envMapIntensity={1.3} />
    </instancedMesh>
    <instancedMesh ref={roofs} args={[undefined, undefined, buildings.length]} receiveShadow>
      <boxGeometry /><meshStandardMaterial color={palette.roof} roughness={.82} />
    </instancedMesh>
    <instancedMesh ref={crowns} args={[undefined, undefined, buildings.length]} castShadow>
      <boxGeometry /><meshStandardMaterial color={palette.concrete} map={texture} roughness={.65} />
    </instancedMesh>
  </>;
}
function StreetDetails() {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const dummy = new Object3D(); let i = 0;
    for (let column = -5; column <= 5; column++) {
      for (let row = -18; row < 13; row++) {
        dummy.position.set(column * 52 + 26, .04, row * 26); dummy.scale.set(.2, .04, 5); dummy.updateMatrix(); ref.current.setMatrixAt(i++, dummy.matrix);
      }
    }
    ref.current.count = i; ref.current.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={ref} args={[undefined, undefined, 360]}><boxGeometry /><meshStandardMaterial color={palette.stripe} roughness={1} /></instancedMesh>;
}
export function Traffic({ trafficRef }: { trafficRef: React.RefObject<InstancedMesh | null> }) {
  return <instancedMesh ref={trafficRef} args={[undefined, undefined, 36]} castShadow>
    <boxGeometry args={[1.7, 1, 3.9]} /><meshStandardMaterial color={palette.concrete} metalness={.45} roughness={.25} />
  </instancedMesh>;
}
export function City() {
  const buildings = useMemo(createCity, []);
  const batches = useMemo(() => [0, 1, 2, 3].map(type => buildings.filter(b => b.type === type)), [buildings]);
  const road = useMemo(roadTexture, []);
  return <>
    <color attach="background" args={[palette.sky]} />
    <fog attach="fog" args={[palette.fog, 190, 780]} />
    <Sky distance={450000} sunPosition={[-400, 110, -750]} turbidity={6} rayleigh={1.2} mieCoefficient={.008} mieDirectionalG={.8} />
    <hemisphereLight args={[palette.ambient, palette.roof, 1.6]} />
    <directionalLight position={[-130, 220, -160]} intensity={3.3} color={palette.sunlight} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-170} shadow-camera-right={170} shadow-camera-top={170} shadow-camera-bottom={-170} shadow-camera-far={550} shadow-bias={-.001} />
    <Environment resolution={128}>
      <Lightformer form="rect" intensity={2} color={palette.ambient} position={[0, 80, 0]} rotation-x={Math.PI / 2} scale={[200, 200, 1]} />
      <Lightformer form="rect" intensity={3} color={palette.sunlight} position={[-100, 70, -100]} rotation-y={Math.PI / 4} scale={[100, 80, 1]} />
    </Environment>
    <mesh rotation-x={-Math.PI / 2} position={[0, -.02, -150]} receiveShadow><planeGeometry args={[1500, 1500]} /><meshStandardMaterial map={road} color={palette.road} roughness={.96} /></mesh>
    {batches.map((batch, i) => <BuildingBatch buildings={batch} type={i} key={i} />)}
    <StreetDetails />
    {/* Hudson waterfront and an elevated crossing at the city boundary. */}
    <mesh position={[-390, .2, -180]} rotation-x={-Math.PI / 2}><planeGeometry args={[180, 1100]} /><meshStandardMaterial color={palette.water} metalness={.55} roughness={.24} /></mesh>
    <mesh position={[-385, 17, -240]}><boxGeometry args={[220, 2, 16]} /><meshStandardMaterial color={palette.concrete} /></mesh>
    {[-420, -350].map(x => <mesh key={x} position={[x, 27, -240]}><boxGeometry args={[4, 54, 20]} /><meshStandardMaterial color={palette.concrete} roughness={.8} /></mesh>)}
    {/* Landing pad, vents and mast on the starting rooftop. */}
    <mesh position={[0, 92.72, 115]} rotation-x={-Math.PI / 2}><ringGeometry args={[5.5, 5.8, 48]} /><meshStandardMaterial color={palette.stripe} /></mesh>
    <mesh position={[-11, 94, 115]} castShadow><boxGeometry args={[4, 2.5, 6]} /><meshStandardMaterial color={palette.glassDark} metalness={.5} roughness={.5} /></mesh>
    <mesh position={[11, 104, 119]}><cylinderGeometry args={[.18, .25, 21, 6]} /><meshStandardMaterial color={palette.black} /></mesh>
  </>;
}