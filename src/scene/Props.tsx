import { useEffect, useMemo, useRef } from 'react';
import { useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { colliders } from './terrain';

function shadowAll(o: THREE.Object3D) {
  o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } });
}

/** جمل بحركة Idle */
export function Camel({ position, rotation = 0, anim = 'Idle_01' }: { position: [number, number, number]; rotation?: number; anim?: string }) {
  const { scene, animations } = useGLTF('/models/camel.glb');
  const obj = useMemo(() => { const o = clone(scene); shadowAll(o); return o; }, [scene]);
  const ref = useRef<THREE.Group>(null);
  const { actions, names } = useAnimations(animations, ref);
  useEffect(() => {
    const n = names.find((x) => x.startsWith('Armature') && x.endsWith(anim)) ?? names.find((x) => x.endsWith(anim));
    const a = n ? actions[n] : undefined;
    a?.reset().fadeIn(0.3).play();
    if (a) a.time = Math.random() * 3;
    return () => { a?.fadeOut(0.2); };
  }, [actions, names, anim]);
  const px = position[0], pz = position[2];
  useEffect(() => { // يُزال عند التفكيك حتى لا تتراكم نسخ مكررة
    const c = { x: px, z: pz, r: 0.9 }; colliders.circles.push(c);
    return () => { const i = colliders.circles.indexOf(c); if (i >= 0) colliders.circles.splice(i, 1); };
  }, [px, pz]);
  return <group ref={ref} position={position} rotation={[0, rotation, 0]}><primitive object={obj} /></group>;
}

useGLTF.preload('/models/camel.glb');
