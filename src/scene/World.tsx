import VoiceZones from './VoiceZones';
import Districts from './Districts';
import BrandSign from './BrandSign';
import { lazy, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Sky, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import Ground from './Ground';
import Mountains from './Mountains';
import Avatar from './Avatar';
import Player from './Player';
import RemotePlayers from './RemotePlayers';
import SigaBoard from './SigaBoard';
import RaceTrack from './RaceTrack';
import { Camel } from './Props';
import BedouinTent from './BedouinTent';
import FirePit from './FirePit';
import { PalmGrove, AcaciaTrees } from './Palms';
import { Village, Well, Scatter, LightPosts } from './Najdi';
import { colliders } from './terrain';
import { useGame, type Gfx } from '../store';

const PostFx = lazy(() => import('./PostFx'));
const SUN: [number, number, number] = [-80, 30, -42];
const Q = new URLSearchParams(location.search);
/** عدد الأضواء النقطية المسموح لكل جودة (الأقوى أولًا: النار ثم فانوس الخيمة) */
const POINT_LIGHTS: Record<Gfx, number> = { high: 99, low: 2, min: 1 };

/** كاميرا سينمائية أثناء شاشة الدخول */
function JoinCamera() {
  useFrame(({ camera, clock }) => {
    if (Q.has('face')) { camera.position.set(0.0, 1.52, 15.55); camera.lookAt(0, 1.52, 14.5); return; }
    if (Q.has('mid')) { camera.position.set(0.2, 1.25, 17.4); camera.lookAt(0, 1.05, 14.5); return; }
    if (Q.has('body')) { camera.position.set(0, 1.0, 19.2); camera.lookAt(0, 0.95, 14.5); return; }
    const t = clock.elapsedTime * 0.1;
    camera.position.set(Math.sin(t) * 1.5 - 1, 1.9, 19.5);
    camera.lookAt(2.3, 1.4, 14.5);
  });
  return null;
}

/** شخصية شاشة الدخول: تشترك وحدها في المظهر حتى لا يُعاد رسم العالم كله مع كل تعديل */
function JoinStage() {
  const look = useGame((s) => s.look);
  return (
    <>
      <JoinCamera />
      <group position={[0, 0, 14.5]}><Avatar look={look} spin={!Q.has('face') && !Q.has('body') && !Q.has('mid')} /></group>
    </>
  );
}

/**
 * تجهيز المشهد قبل أول إطار (حلقة الرسم متوقفة حتى onReady):
 * ميزانية الأضواء، خريطة ظل ثابتة في الجودة المتوسطة، وتجميع الشيدرات بلا تجميد للصفحة.
 */
function Boot({ gfx, sun, dyn, onReady }: { gfx: Gfx; sun: React.RefObject<THREE.DirectionalLight | null>; dyn: React.RefObject<THREE.Group | null>; onReady?: () => void }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera), advance = useThree((s) => s.advance);
  const phase = useGame((s) => s.phase);
  const done = useRef(false);
  const prep = () => {
    const pts: THREE.PointLight[] = [];
    scene.traverse((o) => { if ((o as THREE.PointLight).isPointLight) pts.push(o as THREE.PointLight); });
    pts.sort((a, b) => b.intensity * b.distance - a.intensity * a.distance).forEach((l, i) => { l.visible = i < POINT_LIGHTS[gfx]; });
    const s = sun.current;
    if (gfx === 'low' && s) { // الشمس ثابتة: نرسم خريطة الظل مرة واحدة بدون الشخصيات (لها ظل دائري تحتها)
      dyn.current?.traverse((o) => { o.castShadow = false; });
      s.shadow.autoUpdate = false; s.shadow.needsUpdate = true;
    }
  };
  useEffect(() => {
    let dead = false;
    prep();
    // مع المؤثرات يُرسم المشهد إلى هدف وسيط (ألوان خطية بلا tone mapping): نجمّع الشيدرات بنفس الإعداد
    const rt = gfx === 'high' ? new THREE.WebGLRenderTarget(1, 1) : null;
    if (rt) gl.setRenderTarget(rt);
    const compiled = gl.compileAsync(scene, camera).catch(() => {});
    if (rt) gl.setRenderTarget(null);
    void compiled.then(() => {
      rt?.dispose(); if (dead) return;
      advance(performance.now()); // أول إطار فعلي والشاشة ما زالت مغطاة
      done.current = true; onReady?.();
    });
    return () => { dead = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // عناصر تظهر بعد الدخول (لوحة السيجة…): نعيد ضبط الأضواء وخريطة الظل
    if (!done.current) return;
    prep(); const t = setTimeout(prep, 1500); return () => clearTimeout(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function World({ onReady }: { onReady?: () => void }) {
  const phase = useGame((s) => s.phase);
  const gfx = useGame((s) => s.settings.gfx), min = gfx === 'min';
  const sun = useRef<THREE.DirectionalLight>(null), dyn = useRef<THREE.Group>(null);
  const frame = useRef(0);
  // الجودة العالية: خريطة ظل الشمس تُحدَّث كل إطارين (المشهد صار واسعًا، والفرق لا يُرى)
  useFrame(() => { const s = sun.current; if (s && gfx === 'high') { s.shadow.autoUpdate = false; s.shadow.needsUpdate = frame.current++ % 2 === 0; } });
  useMemo(() => { colliders.circles.length = 0; colliders.boxes.length = 0; }, []); // مشهد جديد (تغيير الجودة يعيد إنشاءه): نبدأ بحواجز نظيفة
  return (
    <>
      <color attach="background" args={['#f0a878']} />
      <fog attach="fog" args={['#e8b088', 60, 420]} />
      <Sky distance={450000} sunPosition={SUN} turbidity={8} rayleigh={2.4} mieCoefficient={0.005} mieDirectionalG={0.96} />
      {/* إضاءة بيئية دافئة للانعكاسات */}
      <Environment resolution={min ? 64 : 256}>
        <Lightformer form="rect" intensity={7} color="#ffb070" scale={[40, 14, 1]} position={[-40, 8, -22]} rotation-y={Math.PI / 2.4} />
        <Lightformer form="rect" intensity={1.2} color="#9fb0e0" scale={[80, 80, 1]} position={[0, 40, 0]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.1} color="#d9965a" scale={[80, 80, 1]} position={[0, -10, 0]} rotation-x={-Math.PI / 2} />
        <Lightformer form="rect" intensity={1.8} color="#e8885a" scale={[60, 10, 1]} position={[40, 6, 30]} rotation-y={-Math.PI / 2.4} />
      </Environment>
      <hemisphereLight args={['#b7c4e8', '#e0a878', 0.85]} />
      <directionalLight
        ref={sun} position={SUN} intensity={3.4} color="#ffcf9a" castShadow={!min}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} shadow-normalBias={0.035} shadow-radius={3}
        shadow-camera-left={-114} shadow-camera-right={114} shadow-camera-top={114} shadow-camera-bottom={-114} shadow-camera-near={10} shadow-camera-far={230}
      />
      <Ground />
      <Mountains />
      <Scatter />
      <PalmGrove />
      <AcaciaTrees />
      <Village />
      <Well position={[20, 14]} />
      <BedouinTent position={[0, 0, -14]} />
      <FirePit position={[0, 0, 3]} />
      <LightPosts center={[0, 3]} radius={11} />
      {phase === 'play' && <SigaBoard />}
      {phase === 'play' && <VoiceZones />}
      {phase === 'play' && <BrandSign />}
      <Districts />
      <RaceTrack />
      <Camel position={[16, 0, 2]} rotation={-1.2} />
      <Camel position={[-17, 0, 7]} rotation={1.9} anim="Idle_02" />
      <Camel position={[-24, 0, -8]} rotation={0.6} />
      {/* كل الشخصيات في مجموعة واحدة: تُستثنى من خريطة الظل الثابتة */}
      <group ref={dyn}>{phase === 'join' ? <JoinStage /> : <><Player /><RemotePlayers /></>}</group>
      {gfx === 'high' && <PostFx />}
      <Boot gfx={gfx} sun={sun} dyn={dyn} onReady={onReady} />
    </>
  );
}
