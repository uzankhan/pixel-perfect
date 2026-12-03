import { forwardRef, useImperativeHandle, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Bone, Box3, Color, Euler, Group, Mesh, MeshStandardMaterial, Quaternion, PlaneGeometry } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import heroAsset from '@/assets/models/superhero.glb.asset.json';
import { palette } from '../palette';
import { emblemTexture } from './textures';

export type HeroHandle = { group: Group; pose: (mode: string, time: number, speed: number, dt: number, hand: number, trick: number) => void };
export const Hero = forwardRef<HeroHandle>(function Hero(_, ref) {
  const { scene } = useGLTF(heroAsset.url);
  const hero = useMemo(() => {
    const model = clone(scene); const bones = new Map<string, { bone: Bone; base: Quaternion }>();
    const suit = new MeshStandardMaterial({ color: palette.white, roughness: .48, metalness: .2 });
    suit.onBeforeCompile = shader => {
      shader.uniforms['suitRed'] = { value: new Color(palette.red) };
      shader.uniforms['suitBlue'] = { value: new Color(palette.blue) };
      shader.uniforms['suitWeb'] = { value: new Color(palette.black) };
      shader.vertexShader = 'varying vec3 suitPosition;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsuitPosition = position;');
      shader.fragmentShader = 'varying vec3 suitPosition; uniform vec3 suitRed; uniform vec3 suitBlue; uniform vec3 suitWeb;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float y = suitPosition.y;
        float x = abs(suitPosition.x);
        bool redZone = y > 1.48 || y < .42 || (y > 1.08 && x < .215) || x > .64;
        vec3 suitColor = redZone ? suitRed : suitBlue;
        float angle = atan(suitPosition.x, suitPosition.z);
        float grid = min(abs(sin(y * 42.0 + x * 3.0)), abs(sin(angle * 9.0)));
        if (redZone) suitColor = mix(suitWeb, suitColor, smoothstep(.02,.075,grid));
        diffuseColor.rgb *= suitColor;
      `);
    };
    model.traverse(object => {
      if (object instanceof Bone) bones.set(object.name, { bone: object, base: object.quaternion.clone() });
      if (object instanceof Mesh) {
        object.castShadow = true;
        if (object.name === 'Eyebrows') object.visible = false;
        else if (object.name === 'Eyes') object.material = new MeshStandardMaterial({ color: palette.white, emissive: palette.white, emissiveIntensity: .6 });
        else object.material = suit;
      }
    });
    const box = new Box3().setFromObject(model); const height = box.max.y - box.min.y;
    const scale = 2.7 / height; model.scale.setScalar(scale); model.position.y = -box.min.y * scale;
    const group = new Group(); group.add(model);
    const texture = emblemTexture();
    const emblem = new Mesh(new PlaneGeometry(.3, .36), new MeshStandardMaterial({ map: texture, transparent: true, depthWrite: false, roughness: .4 }));
    emblem.position.set(0, 1.28, -.166); emblem.rotation.y = Math.PI; model.add(emblem);
    const target = new Quaternion(), euler = new Euler();
    return { group, model, bones, target, euler };
  }, [scene]);
  useImperativeHandle(ref, () => ({
    group: hero.group,
    pose(mode, time, speed, dt, hand, trick) {
      const swinging = mode === 'SWING', crouch = mode === 'PERCHED', zip = mode === 'ZIP', wall = mode === 'WALL';
      const running = mode === 'GROUND' && speed > 3;
      const gait = running || wall ? Math.sin(time * (wall ? 9 : 11)) * .6 : 0;
      const blend = 1 - Math.exp(-14 * Math.min(dt, .1));
      const adjust = (name: string, x: number, y: number, z: number) => {
        const b = hero.bones.get(name); if (!b) return;
        hero.euler.set(x, y, z); hero.target.setFromEuler(hero.euler).premultiply(b.base);
        b.bone.quaternion.slerp(hero.target, blend);
      };
      adjust('upperarm_l', wall ? -1.6 + gait : zip ? -1.45 : swinging && hand === 0 ? -1.3 : crouch ? -.8 : -gait, 0, swinging && hand === 0 ? 1 : crouch ? -.8 : -1.35);
      adjust('upperarm_r', wall ? -1.6 - gait : zip ? -1.45 : swinging && hand === 1 ? -1.3 : crouch ? -.8 : gait, 0, swinging && hand === 1 ? -1 : crouch ? .8 : 1.35);
      adjust('lowerarm_l', crouch ? -.9 : swinging ? -.3 : -.15, 0, 0);
      adjust('lowerarm_r', crouch ? -.9 : swinging ? -.3 : -.15, 0, 0);
      adjust('thigh_l', crouch ? -1.65 : swinging ? -.65 : gait, 0, -.1);
      adjust('thigh_r', crouch ? -1.35 : swinging ? .3 : -gait, 0, .1);
      adjust('calf_l', crouch ? 1.9 : swinging ? .9 : Math.max(0, -gait) * 1.5, 0, 0);
      adjust('calf_r', crouch ? 1.7 : swinging ? .6 : Math.max(0, gait) * 1.5, 0, 0);
      adjust('spine_01', crouch ? .55 : running ? .2 : -.1, 0, 0);
      const tilt = mode === 'DIVE' ? -1.3 : swinging ? -.45 : wall ? -.15 : 0;
      const flip = trick > 0 ? (1 - trick) * Math.PI * 2 : 0;
      hero.model.rotation.x = tilt + (mode === 'ROLL' ? time * 12 : flip);
      hero.model.position.y = crouch ? -.55 : 0;
    },
  }), [hero]);
  return <group>
    <primitive object={hero.group} />
  </group>;
});