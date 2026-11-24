import { forwardRef, useImperativeHandle, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Bone, Box3, Color, Euler, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import heroAsset from '@/assets/models/superhero.glb.asset.json';
import { palette } from '../palette';
import { emblemTexture } from './textures';

export type HeroHandle = { group: Group; pose: (mode: string, time: number, speed: number) => void };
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
        float grid = min(abs(sin(y * 58.0 + x * 8.0)), abs(sin(angle * 9.0)));
        if (redZone) suitColor = mix(suitWeb, suitColor, smoothstep(.035,.13,grid));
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
    const back = new Mesh(); // An emblem on the suit, not a substitute for the real character model.
    const texture = emblemTexture();
    return { group, model, bones, texture, back };
  }, [scene]);
  useImperativeHandle(ref, () => ({
    group: hero.group,
    pose(mode, time, speed) {
      const swinging = mode === 'SWINGING'; const crouch = mode === 'PERCHED'; const zip = mode === 'POINT LAUNCH';
      const adjust = (name: string, x: number, y: number, z: number) => {
        const b = hero.bones.get(name); if (!b) return;
        const target = b.base.clone().multiply(new Quaternion().setFromEuler(new Euler(x, y, z)));
        b.bone.quaternion.slerp(target, .22);
      };
      adjust('upperarm_l', swinging ? -2.2 : crouch ? -.6 : -.3, 0, swinging ? -.35 : 1.22);
      adjust('upperarm_r', swinging ? -1 : crouch ? -.6 : -.3, 0, swinging ? -.65 : -1.22);
      adjust('lowerarm_l', crouch ? -.8 : swinging ? -.22 : -.4, 0, 0);
      adjust('lowerarm_r', crouch ? -.8 : -.3, 0, 0);
      adjust('thigh_l', crouch ? -1.5 : swinging ? -.65 : -.1 + Math.sin(time * 3) * .1, 0, -.12);
      adjust('thigh_r', crouch ? -1.2 : swinging ? .25 : .2, 0, .12);
      adjust('calf_l', crouch ? 1.8 : swinging ? .8 : .25, 0, 0);
      adjust('calf_r', crouch ? 1.6 : .55, 0, 0);
      adjust('spine_01', crouch ? .55 : -.1, 0, 0);
      hero.model.rotation.x = zip ? Math.sin(time * 8) * .55 : mode === 'DIVING' ? -1.15 : swinging ? -.35 : -.08;
    },
  }), [hero]);
  return <group>
    <primitive object={hero.group} />
  </group>;
});