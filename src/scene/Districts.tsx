import { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import * as F from './fabrics';
import FirePit from './FirePit';
import { LightPosts, Well } from './Najdi';
import { Camel } from './Props';

export const STAGE: [number, number] = [46, 48];
const CUSH = ['#8f1d1d', '#c88a2b', '#1f6f6b', '#5a2433'];

/** مناطق الحلقة الخارجية: واحة شرقًا، ساحة سمر غربًا، ومنصة خطابة بمقاعد جمهور جنوب-شرق */
export default function Districts() {
  const mats = useMemo(() => CUSH.map((c) => new THREE.MeshStandardMaterial({ map: F.cushion(c), roughness: 0.9 })), []);
  const sadu = useMemo(() => F.sadu([3, 1]), []), wood = useMemo(() => F.wood(), []);
  return (
    <>
      <Well position={[64, 1]} />
      <Camel position={[72, 0, -12]} rotation={2.4} anim="Idle_02" />
      <FirePit position={[-62, 0, 4]} />
      <LightPosts center={[-62, 4]} radius={9} />
      <Camel position={[-50, 0, -8]} rotation={-0.8} />
      <Camel position={[10, 0, -56]} rotation={0.4} />
      {/* سمرة الجنوب خلف المضمار + قافلة شرقًا */}
      <FirePit position={[0, 0, 72]} />
      <LightPosts center={[0, 72]} radius={9} />
      <Camel position={[88, 0, -18]} rotation={-0.35} />
      <Camel position={[92, 0, -11]} rotation={-0.35} anim="Idle_02" />
      <Camel position={[95, 0, -4]} rotation={-0.3} />
      {/* المنصة: خلفية سدو على عمودين، وصفوف مساند للجمهور شمالها */}
      <group position={[STAGE[0], 0, STAGE[1]]}>
        {[-3, 3].map((x) => <mesh key={x} position={[x, 1.6, 2.7]} castShadow><cylinderGeometry args={[0.07, 0.09, 3.2, 10]} /><meshStandardMaterial map={wood} color="#4a2d1a" roughness={0.85} /></mesh>)}
        <mesh position={[0, 2.0, 2.7]} rotation={[0, Math.PI, 0]} castShadow><planeGeometry args={[6, 2.2]} /><meshStandardMaterial map={sadu} side={THREE.DoubleSide} roughness={1} /></mesh>
        {[0, 1, 2].flatMap((r) => Array.from({ length: 7 }, (_, i) => (
          <RoundedBox key={`${r}-${i}`} args={[1.0, 0.22, 1.0]} radius={0.07} smoothness={3} position={[(i - 3) * 1.5, 0.12, -5 - r * 1.8]} castShadow receiveShadow material={mats[(i + r) % CUSH.length]} />
        )))}
      </group>
    </>
  );
}
