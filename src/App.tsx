import { Suspense } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import * as THREE from 'three';
import World from './scene/World';
import Join from './ui/Join';
import Hud from './ui/Hud';
import { useGame, COARSE } from './store';
import { useT } from './i18n';
import Perf from './scene/Perf';
import TouchControls from './ui/TouchControls';
import { useEffect, useState } from 'react';

/** تبقى حتى يُرسم أول إطار فعلي (بعد تحميل الملفات وتجهيز الشيدرات) */
/** drei Html يعيد إنشاء جذره إذا اتصلت أحداث اللوحة بعد تركيبه (فتختفي بطاقة الاسم بعد تبديل الجودة): لا نركّب العالم قبل الاتصال */
function Connected({ on }: { on: () => void }) {
  const c = useThree((s) => s.events.connected);
  useEffect(() => { if (c) on(); }, [c]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function Loader({ ready }: { ready: boolean }) {
  const { progress, active } = useProgress();
  return <div className={'loader' + (active || !ready ? '' : ' gone')}><div className="spin" /><span>{useT()('loading_camp')} {Math.round(progress)}%</span></div>;
}

export default function App() {
  const phase = useGame((s) => s.phase);
  const gfx = useGame((s) => s.settings.gfx);
  useEffect(() => { // إبقاء الشاشة مضاءة أثناء الاجتماع (الجوال)
    let lock: { release: () => Promise<void> } | null = null;
    const req = async () => { try { lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') ?? null; } catch { /* */ } };
    if (phase === 'play') { void req(); const v = () => { if (document.visibilityState === 'visible') void req(); }; document.addEventListener('visibilitychange', v); return () => { document.removeEventListener('visibilitychange', v); void lock?.release(); }; }
  }, [phase]);
  const lang = useGame((s) => s.settings.lang);
  const [readyGfx, setReadyGfx] = useState('');
  const ready = readyGfx === gfx;
  // تغيير الجودة يعيد إنشاء اللوحة (التنعيم يُحدَّد عند إنشاء سياق WebGL) على خطوتين: نُفرغ المشهد أولًا
  // لتُنظَّف بطاقات الأسماء (drei Html) داخل لوحتها، ثم ننشئ اللوحة الجديدة — وإلا رمى React خطأ removeChild
  const [canvasGfx, setCanvasGfx] = useState(gfx);
  const [live, setLive] = useState('');
  useEffect(() => { if (canvasGfx !== gfx) { const t = setTimeout(() => setCanvasGfx(gfx), 150); return () => clearTimeout(t); } }, [gfx, canvasGfx]);
  return (
    <>
      <Canvas
        style={{ direction: 'ltr' }} // لافتات <Html> تُحسب مواضعها من اليسار؛ في RTL كانت تنزاح بعرضها
        key={canvasGfx} frameloop={ready ? 'always' : 'never'}
        shadows={canvasGfx !== 'min' && 'percentage'} dpr={canvasGfx === 'min' ? 1 : canvasGfx === 'low' ? (COARSE ? [1, 1.5] : 1) : [1, COARSE ? 1.5 : 1.75]} camera={{ fov: 50, near: 0.1, far: 900, position: [0, 3, 22] }}
        // 'percentage' = PCFShadowMap صراحةً: three يحوّل النوع الافتراضي (soft) إليه عند أول إطار فيُبطل الشيدرات المجهّزة مسبقًا
        // high: المؤثرات تتولى tone mapping وتنعيم الحواف (SMAA)؛ low: MSAA من المتصفح؛ min: بلا تنعيم
        gl={{ antialias: canvasGfx === 'low', toneMapping: canvasGfx === 'high' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => { gl.debug.checkShaderErrors = import.meta.env.DEV; }}
      >
        <Connected on={() => setLive(canvasGfx)} />
        {canvasGfx === gfx && live === gfx && <Suspense fallback={null}><World onReady={() => setReadyGfx(gfx)} /><Perf /></Suspense>}
      </Canvas>
      <Loader key={lang} ready={ready} />
      {phase === 'join' ? <Join /> : <><Hud /><TouchControls /></>}
    </>
  );
}
