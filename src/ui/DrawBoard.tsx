import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store';
import { useDraw, type Stroke } from '../draw';
import { sendDraw } from '../net';
import { useT } from '../i18n';
import Icon from './Icon';

const COLORS = ['#1a1a1a', '#c0392b', '#1f7a4d', '#1f5fa8', '#e3a52a', '#ffffff']; // الأبيض = ممحاة
const W = 800, H = 600;
const paint = (x: CanvasRenderingContext2D, s: Stroke) => {
  x.strokeStyle = s.c; x.lineWidth = s.w; x.lineCap = x.lineJoin = 'round'; x.beginPath();
  for (let i = 0; i < s.pts.length; i += 2) x[i ? 'lineTo' : 'moveTo'](s.pts[i] * W, s.pts[i + 1] * H);
  if (s.pts.length === 2) x.lineTo(s.pts[0] * W + 0.1, s.pts[1] * H);
  x.stroke();
};

/** لعبة الرسم لجلسة القروب: واحد يطلب كلمة ويرسمها والباقي يخمّنون بالصوت */
export default function DrawBoard() {
  const t = useT();
  const inGroup = useGame((s) => s.voice.in[s.myId] === 'group'), myId = useGame((s) => s.myId);
  const { strokes, by, word } = useDraw();
  const byName = useGame((s) => s.players[by]?.name);
  const [open, setOpen] = useState(false), [color, setColor] = useState(COLORS[0]);
  const cv = useRef<HTMLCanvasElement>(null), drawn = useRef(0), buf = useRef<number[]>([]), down = useRef(false);

  useEffect(() => { if (!inGroup) setOpen(false); }, [inGroup]);
  useEffect(() => {
    const x = cv.current?.getContext('2d'); if (!x) { drawn.current = 0; return; }
    if (strokes.length < drawn.current || drawn.current === 0) { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); drawn.current = 0; }
    for (let i = drawn.current; i < strokes.length; i++) paint(x, strokes[i]);
    drawn.current = strokes.length;
  }, [strokes, open]);
  const width = color === '#ffffff' ? 26 : 5;
  const flush = () => { const p = buf.current; if (p.length < 2) return; sendDraw('s', { c: color, w: width, pts: p }); buf.current = down.current ? p.slice(-2) : []; };
  useEffect(() => { if (!open) return; const i = setInterval(() => { if (buf.current.length > 2) flush(); }, 120); return () => clearInterval(i); });

  if (!inGroup) return null;
  if (!open) return <button className="drawbtn" onClick={() => { drawn.current = 0; setOpen(true); }}><Icon n="pen" size={17} />{t('draw_open')}</button>;
  const pt = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
  const add = (e: React.PointerEvent) => { const p = pt(e), b = buf.current; b.push(p[0], p[1]); const x = cv.current!.getContext('2d')!; paint(x, { c: color, w: width, pts: b.slice(-4) }); if (b.length >= 180) flush(); };
  return (
    <div className="camprev" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="cp-card draw-card">
        <div className="cp-h"><b><Icon n="pen" size={18} />{t('draw_open')}</b><button onClick={() => setOpen(false)} aria-label={t('close')}><Icon n="close" /></button></div>
        <div className="draw-info">{by === myId && word ? <>{t('draw_word')} <b>{word}</b></> : by && byName ? <>{byName} {t('draw_guess')}</> : t('draw_free')}</div>
        <canvas ref={cv} width={W} height={H} className="draw-cv"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down.current = true; buf.current = []; add(e); }}
          onPointerMove={(e) => { if (down.current) add(e); }}
          onPointerUp={() => { down.current = false; flush(); }} onPointerCancel={() => { down.current = false; flush(); }} />
        <div className="draw-bar">
          {COLORS.map((c) => <button key={c} className={'draw-c' + (c === color ? ' on' : '')} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />)}
          <span style={{ flex: 1 }} />
          <button className="draw-b" onClick={() => sendDraw('clear')}>{t('draw_clear')}</button>
          <button className="draw-b gold" onClick={() => sendDraw('word')}>{t('draw_new')}</button>
        </div>
      </div>
    </div>
  );
}
