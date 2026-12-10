import { useEffect, useMemo, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGame, type Zone } from '../store';
import { useT, type Key } from '../i18n';
import { colliders } from './terrain';
import { cushion, sadu, wood } from './fabrics';
import { player } from './Player';
import { cells, GLYPH, useChess } from '../chess';

const NAME: Record<string, Key> = { group: 'vz_group', group2: 'vz_group', group3: 'vz_group', group4: 'vz_group', table: 'vz_table', stage: 'vz_stage' };

/** رقعة الطاولة تعرض وضع اللعبة الحالي لكل من يمر */
function chessTex(fen: string) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!, b = cells(fen);
  x.font = '52px "Segoe UI Symbol", "Noto Sans Symbols2", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 3;
  for (let i = 0; i < 64; i++) {
    const px = (i & 7) * 64, py = (i >> 3) * 64, p = b[i];
    x.fillStyle = (i + (i >> 3)) % 2 ? '#3a2416' : '#ecd9b0'; x.fillRect(px, py, 64, 64);
    if (p) { const wh = p === p.toUpperCase(); x.strokeStyle = wh ? '#000' : '#fff'; x.fillStyle = wh ? '#fff' : '#111'; x.strokeText(GLYPH[p.toLowerCase()], px + 32, py + 34); x.fillText(GLYPH[p.toLowerCase()], px + 32, py + 34); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** جلسة صوت خاصة: سجادة بأربعة فوانيس، مساند، ولافتة تبيّن العدد. العضوية يحددها الخادم. */
function ZoneSpot({ z }: { z: Zone }) {
  const t = useT();
  const n = useGame((s) => Object.values(s.voice.in).filter((v) => v === z.id).length);
  const mine = useGame((s) => s.voice.in[s.myId] === z.id);
  const [near, setNear] = useState(false);
  useFrame(() => { const d = Math.hypot(player.pos.x - z.x, player.pos.z - z.z) < 22; if (d !== near) setNear(d); });
  const rug = useMemo(() => sadu([z.h, z.h * 0.75]), [z.h]), wd = useMemo(() => wood(), []), fen = useChess((c) => c.fen), board = useMemo(() => chessTex(fen), [fen]);
  const cush = useMemo(() => cushion(z.kind === 'near' ? '#1f4d4a' : '#8f1d1d'), [z.kind]);
  const table = z.id === 'table';
  useEffect(() => () => board.dispose(), [board]);
  useEffect(() => {
    if (!table) return; const c = { x: z.x, z: z.z, r: 0.55 }; colliders.circles.push(c);
    return () => { const i = colliders.circles.indexOf(c); if (i >= 0) colliders.circles.splice(i, 1); };
  }, [table, z.x, z.z]);
  const grp = z.id.startsWith('group') || !!z.team, seats = z.team ? 6 : grp ? 8 : z.kind === 'stage' ? 0 : 2, ring = grp ? z.h - 0.75 : 0.95;
  const p = z.h - 0.08;
  return (
    <group position={[z.x, 0, z.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} receiveShadow><planeGeometry args={[z.h * 2 + 0.3, z.h * 2 + 0.3]} /><meshStandardMaterial color={mine ? '#e3b45a' : '#2a1a12'} roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]} receiveShadow><planeGeometry args={[z.h * 2, z.h * 2]} /><meshStandardMaterial map={rug} roughness={1} /></mesh>
      {[[-p, -p], [p, -p], [-p, p], [p, p]].map(([x, zz], i) => (
        <group key={i} position={[x, 0, zz]}>
          <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.045, 0.06, 1.1, 10]} /><meshStandardMaterial map={wd} roughness={0.9} /></mesh>
          <mesh position={[0, 1.16, 0]}><sphereGeometry args={[0.085, 12, 10]} /><meshStandardMaterial color="#ffe2a8" emissive="#ffb45a" emissiveIntensity={mine ? 2.4 : 1.1} /></mesh>
        </group>
      ))}
      {Array.from({ length: seats }, (_, i) => { const a = (i / seats) * Math.PI * 2 + (seats === 2 ? Math.PI / 2 : 0); return (
        <mesh key={i} position={[Math.cos(a) * ring, 0.13, Math.sin(a) * ring]} rotation={[0, -a, 0]} castShadow receiveShadow><boxGeometry args={[0.62, 0.2, 0.78]} /><meshStandardMaterial map={cush} roughness={0.95} /></mesh>); })}
      {table && <>
        <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.36, 0.42, 0.4, 20]} /><meshStandardMaterial map={wd} roughness={0.85} /></mesh>
        <mesh position={[0, 0.43, 0]} castShadow><boxGeometry args={[0.78, 0.06, 0.78]} /><meshStandardMaterial map={wd} roughness={0.8} /></mesh>
        <mesh position={[0, 0.465, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.66, 0.66]} /><meshStandardMaterial map={board} roughness={0.6} /></mesh>
      </>}
      {near && (
        <Html position={[0, 2.75, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className={'board-label vz' + (mine ? ' in' : '')}>
            <b>{z.label ?? t(NAME[z.id] ?? 'vz_duo')} <i>{n}/{z.cap}</i></b>
            <small>{n >= z.cap && !mine ? t('vz_full') : t(z.team ? 'vz_team' : z.kind === 'near' ? 'vz_near' : z.kind === 'stage' ? 'vz_stage_hint' : 'vz_private')}</small>
          </div>
        </Html>
      )}
    </group>
  );
}

export default function VoiceZones() {
  const zones = useGame((s) => s.voice.zones);
  return <>{zones.map((z) => <ZoneSpot key={z.id} z={z} />)}</>;
}
