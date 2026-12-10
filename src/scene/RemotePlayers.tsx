import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Avatar, { AvatarHandle } from './Avatar';
import Tag from './Tag';
import { live, useGame, type Gfx, type Remote } from '../store';
import { bus } from '../net';
import { player } from './Player';
import type { EmoteName } from './avatarBuilder';

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** شخصية لاعب آخر: تتحرك بسلاسة نحو آخر موضع وصل من الخادم */
// عدد الشخصيات الكاملة (الأقرب إليّ)؛ الباقي يُرسم مجسّمًا مبسّطًا بلا عظام ولا اسم حتى لا يثقل المشهد مع الأعداد الكبيرة
const FULL: Record<Gfx, number> = { high: 24, low: 12, min: 6 };
const farBody = new THREE.CapsuleGeometry(0.25, 0.95, 4, 10), farHead = new THREE.SphereGeometry(0.17, 12, 10), farCloth = new THREE.SphereGeometry(0.21, 12, 10);
const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
const farSkin = mat('#d9a880');
// [ثوب/عباءة، غطاء الرأس] لكل شكل: رجل 1، رجل 2، امرأة 1، امرأة 2
const farLook = { m0: [mat('#efe9dc'), mat('#c8453f')], m1: [mat('#c9b48e'), mat('#f2efe8')], f0: [mat('#17151a'), mat('#17151a')], f1: [mat('#1e2a52'), mat('#e6dcc8')] };
function FarFigure({ g, c }: { g: 'm' | 'f'; c: number }) {
  const [body, cloth] = farLook[`${g}${c === 1 ? 1 : 0}` as keyof typeof farLook];
  return <><mesh geometry={farBody} material={body} position={[0, 0.74, 0]} /><mesh geometry={farHead} material={farSkin} position={[0, 1.58, 0]} /><mesh geometry={farCloth} material={cloth} position={[0, 1.61, -0.07]} /></>;
}

function RemoteAvatar({ p, full }: { p: Remote; full: boolean }) {
  const g = useRef<THREE.Group>(null);
  const av = useRef<AvatarHandle>(null);
  const first = useRef(true);
  const [hidden, setHidden] = useState(false);
  const key = JSON.stringify(p.look);
  useEffect(() => {
    const onEmote = (e: Event) => { const d = (e as CustomEvent).detail as { id: string; n: EmoteName }; if (d.id === p.id) { av.current?.setSit(false); av.current?.emote(d.n); } };
    bus.addEventListener('emote', onEmote); return () => bus.removeEventListener('emote', onEmote);
  }, [p.id]);
  useFrame((_, dt) => {
    const t = live.get(p.id), o = g.current; if (!t || !o) return;
    if (first.current) { o.position.set(t.x, 0, t.z); o.rotation.y = t.ry; first.current = false; }
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 10);
    o.position.x += (t.x - o.position.x) * k; o.position.z += (t.z - o.position.z) * k;
    o.rotation.y += angDiff(t.ry, o.rotation.y) * k;
    av.current?.setMoving(!!t.mv, 1);
    const gs = useGame.getState(), hs = gs.games.hs;
    const hide = hs.phase === 'hunting' && hs.seeker === gs.myId && p.id !== gs.myId && !hs.found.includes(p.id) && Math.hypot(o.position.x - player.pos.x, o.position.z - player.pos.z) > 4.5;
    const rc = gs.games.race, racing = rc.phase !== 'idle' && rc.joined.includes(p.id);
    o.visible = !racing;
    if ((hide || racing) !== hidden) setHidden(hide || racing);
    if (!!t.sit !== av.current?.sitting) av.current?.setSit(!!t.sit);
  });
  return (
    <group ref={g}>
      {full ? <Avatar key={key} ref={av} look={p.look} /> : <FarFigure g={p.look.g} c={p.look.c} />}
      <Tag id={p.id} name={p.name} role={p.role} away={!p.on} hidden={hidden || !full} />
    </group>
  );
}

export default function RemotePlayers() {
  const players = useGame((s) => s.players);
  const me = useGame((s) => s.myId);
  const gfx = useGame((s) => s.settings.gfx);
  const [near, setNear] = useState<Set<string> | null>(null), acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt; if (acc.current < 0.5) return; acc.current = 0;
    const ids = Object.keys(players).filter((id) => id !== me), k = FULL[gfx];
    if (ids.length <= k) { if (near) setNear(null); return; }
    const d = (id: string) => { const t = live.get(id); return t ? Math.hypot(t.x - player.pos.x, t.z - player.pos.z) : 1e9; };
    const top = ids.sort((a, b) => d(a) - d(b)).slice(0, k);
    if (!near || top.some((id) => !near.has(id))) setNear(new Set(top));
  });
  return <>{Object.values(players).filter((p) => p.id !== me).map((p) => <RemoteAvatar key={p.id} p={p} full={!near || near.has(p.id)} />)}</>;
}
