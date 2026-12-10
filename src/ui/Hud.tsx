import { lazy, Suspense, useEffect, useState } from 'react';
import { useGame } from '../store';
import { adminAct, leave, sendHand } from '../net';
import { toggleCam, toggleMic, toggleScreen } from '../media';
import { useT } from '../i18n';
import { useUI } from './uiStore';
import People from './People';
import Chat from './Chat';
import Settings from './Settings';
import { setAmbientEnabled } from '../audio';
import DrawBoard from './DrawBoard';
import ChessBoard from './ChessBoard';
import Tiles from './Tiles';
import GameHud from './GameHud';
import { canShareScreen } from '../input';
import Icon, { type IconName } from './Icon';
import { clock, useNow } from './hackTime';

// اللوحات الثقيلة تُحمَّل عند الحاجة
const Games = lazy(() => import('./Games'));
const RaceHud = lazy(() => import('./RaceHud'));
const ProjectorPanel = lazy(() => import('./ProjectorPanel'));
const ProjectorOverlay = lazy(() => import('./ProjectorOverlay'));
const Manage = lazy(() => import('./Manage'));
const CamPreview = lazy(() => import('./CamPreview'));
const Hack = lazy(() => import('./Hack'));

function RoomBar() {
  const t = useT();
  const { roomCode, role, locked, players, max, brand } = useGame();
  const [copied, setCopied] = useState(false);
  const count = Object.keys(players).length;
  const owner = role === 'owner';
  const copy = async () => {
    const link = `${location.origin}/?code=${roomCode}`;
    try { await navigator.clipboard.writeText(owner ? link : roomCode); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* */ }
  };
  const copyLabel = copied ? t('copied') : owner ? t('copy_invite') : t('copy_code');
  const endLabel = owner ? t('tb_end') : t('tb_leave');
  return (
    <div className="roombar">
      {brand && <div className="rb-brand" style={{ color: brand.color }}>{brand.name}</div>}
      <div className="rb-code"><small>{t('code_label')}</small><b dir="ltr">{roomCode}</b></div>
      <button className={'rb-btn' + (copied ? ' ok' : '')} onClick={copy} title={copyLabel} aria-label={copyLabel}><Icon n={copied ? 'check' : 'link'} size={18} /><span>{copyLabel}</span></button>
      <div className="rb-count"><Icon n="people" size={18} /><span>{count}<small>/{max}</small></span></div>
      {locked && <div className="rb-lock" title={t('locked_badge')}><Icon n="lock" size={15} /><span>{t('locked_badge')}</span></div>}
      <button className="rb-end" title={endLabel} aria-label={endLabel} onClick={() => { if (!owner) leave(); else if (confirm(t('confirm_end'))) adminAct('end'); }}>
        <Icon n={owner ? 'end' : 'leave'} size={18} flip={!owner} /><span>{owner ? t('tbs_end') : t('tbs_leave')}</span>
      </button>
    </div>
  );
}

function Toast() {
  const toast = useGame((s) => s.toast); const [, tick] = useState(0);
  useEffect(() => { if (!toast) return; const i = setTimeout(() => tick((n) => n + 1), Math.max(30, toast.until - Date.now())); return () => clearTimeout(i); }, [toast]);
  if (!toast || toast.until < Date.now()) return null;
  return <div className={'toast ' + toast.kind} role="status">{toast.text}</div>;
}

/** زر شريط الأدوات: title = الاسم الكامل (تعتمد عليه الاختبارات)، label = الاسم القصير الظاهر */
function B({ on, live, off, muted, ic, title, label, onClick, badge }: { on?: boolean; live?: boolean; off?: boolean; muted?: boolean; ic: IconName; title: string; label?: string; onClick: () => void; badge?: number }) {
  return (
    <button className={(on ? 'on ' : '') + (live ? 'live ' : '') + (muted ? 'muted ' : '') + (off ? 'off' : '')} onClick={onClick} title={title} aria-label={title} aria-pressed={!!(on || live)}>
      <Icon n={ic} /><span>{label ?? title}</span>{badge ? <i>{badge > 99 ? '99+' : badge}</i> : null}
    </button>
  );
}

function Toolbar() {
  const t = useT();
  const { role, locked, perm, gperm, settings, setSettings } = useGame();
  const media = useGame((s) => s.media);
  const proj = useGame((s) => s.proj), myHand = useGame((s) => !!s.players[s.myId]?.hand);
  const { panel, togglePanel, setProjFull } = useUI();
  const staff = role === 'owner' || role === 'mod';
  const can = (w: 'mic' | 'cam' | 'screen') => role === 'owner' || perm[w];
  const blockedAll = role !== 'owner' && !gperm.mic;
  const unread = useGame((s) => s.chat.length);
  const [seen, setSeen] = useState(0);
  const [more, setMore] = useState(false); // ورقة «المزيد» على الجوال
  const hackOn = useGame((s) => s.hack.on); // المدير حدّد الجلسة هاكاثونًا
  useEffect(() => { if (panel === 'chat') setSeen(unread); }, [panel, unread]);
  const open = (p: 'people' | 'chat' | 'proj' | 'games' | 'manage' | 'settings' | 'hack') => { setMore(false); togglePanel(p); };
  const inMore = panel === 'proj' || panel === 'games' || panel === 'manage' || panel === 'settings' || panel === 'hack';
  return (
    <>
      {more && <div className="tb-scrim" onClick={() => setMore(false)} />}
      <div className={'toolbar' + (more ? ' more-open' : '')}>
        <B ic={media.mic ? 'mic' : 'mic-off'} title={t('tb_mic')} label={t('tbs_mic')} live={media.mic} muted={!media.mic} off={!can('mic')} onClick={() => void toggleMic()} />
        <B ic={media.cam ? 'camera' : 'camera-off'} title={t('tb_cam')} live={media.cam} muted={!media.cam} off={!can('cam')} onClick={() => (media.cam ? void toggleCam(false) : useUI.getState().setCamPreview(true))} />
        {canShareScreen() && <B ic="screen" title={t('tb_share')} label={t('tbs_share')} live={media.screen} off={!can('screen')} onClick={() => void toggleScreen()} />}
        <B ic="hand" title={t('hand')} on={myHand} onClick={() => sendHand(!myHand)} />
        <i className="sep" />
        <B ic="people" title={t('tb_people')} on={panel === 'people'} onClick={() => open('people')} />
        <B ic="chat" title={t('tb_chat')} on={panel === 'chat'} onClick={() => open('chat')} badge={panel === 'chat' ? 0 : Math.max(0, unread - seen)} />
        <button className={'tb-more' + (more || inMore ? ' on' : '')} onClick={() => setMore(!more)} title={t('tb_more')} aria-label={t('tb_more')} aria-expanded={more}><Icon n="more" /><span>{t('tb_more')}</span></button>
        <div className="tb-sheet">
          <B ic="projector" title={t('tb_projector')} on={panel === 'proj' || proj.mode !== 'idle'} onClick={() => { setMore(false); if (proj.mode !== 'idle' && panel === 'proj') setProjFull(true); else togglePanel('proj'); }} />
          <B ic="games" title={t('tb_games')} on={panel === 'games'} onClick={() => open('games')} />
          {hackOn && <B ic="flag" title={t('hk_title')} on={panel === 'hack'} onClick={() => open('hack')} />}
          {staff && <B ic="shield" title={t('tb_manage')} on={panel === 'manage'} onClick={() => open('manage')} />}
          <B ic={settings.ambient ? 'sound-on' : 'sound-off'} title={t('tb_ambient')} on={settings.ambient} onClick={() => { const v = !settings.ambient; setSettings({ ambient: v }); setAmbientEnabled(v); }} />
          <B ic="settings" title={t('tb_settings')} on={panel === 'settings'} onClick={() => open('settings')} />
          {role === 'owner' && <B ic={locked ? 'lock' : 'unlock'} title={locked ? t('tb_unlock') : t('tb_lock')} label={locked ? t('tbs_unlock') : t('tbs_lock')} on={locked} onClick={() => adminAct(locked ? 'unlock' : 'lock')} />}
        </div>
        {blockedAll && <small className="tb-note">{t('mic_off_all')}</small>}
      </div>
    </>
  );
}

/** المرحلة الحالية وعدّادها */
function PhaseChip() {
  const t = useT();
  const title = useGame((s) => s.hack.phases[s.hack.cur]?.title), endsAt = useGame((s) => s.hack.endsAt), skew = useGame((s) => s.hackSkew);
  const left = endsAt - (useNow(!!title) + skew);
  if (!title) return null;
  return <div className={'voicechip' + (left <= 0 ? ' rec' : '')}><Icon n="flag" size={15} />{title} · <b dir="ltr">{left > 0 ? clock(left) : t('hk_time_up')}</b></div>;
}

function RecChip() { const t = useT(); return useGame((s) => s.rec) ? <div className="voicechip rec">● {t('rec_on')}</div> : null; }

/** شريط يبيّن من يسمعك الآن: جلسة خاصة، طاولة، أو صوت محيطي */
function VoiceChip() {
  const t = useT();
  const kind = useGame((s) => s.voice.zones.find((z) => z.id === s.voice.in[s.myId])?.kind), mode = useGame((s) => s.voice.mode), call = useGame((s) => s.voice.call);
  if (call) return <div className="voicechip in"><Icon n="unlock" size={15} />{t('call_chip')}</div>;
  if (!kind && mode !== 'near') return null;
  return <div className={'voicechip' + (kind ? ' in' : '')}><Icon n={kind === 'private' ? 'lock' : 'sound-on'} size={15} />{t(kind === 'private' ? 'vz_in_private' : kind === 'near' ? 'vz_in_near' : kind === 'stage' ? 'vz_in_stage' : 'voice_near_on')}</div>;
}

export default function Hud() {
  const t = useT();
  const { conn } = useGame();
  const { panel, projFull, camPreview } = useUI();
  const focus = useGame((s) => s.focus);
  const hackOn = useGame((s) => s.hack.on);
  return (
    <div className="hud">
      <RoomBar />
      <div className="hint"><span><kbd>W A S D</kbd> {t('hint_move')}</span><span><kbd>Shift</kbd> {t('hint_run')}</span><span>{t('hint_drag')}</span><span><kbd>1</kbd>–<kbd>5</kbd> {t('hint_emote')}</span><span><kbd>C</kbd> {t('hint_sit')}</span></div>
      {/* كل ما يظهر أعلى الشاشة يُرصّ في عمود واحد فلا يتراكب: تنبيه الاتصال، الإشعار، لافتات الألعاب، بلاطات الكاميرا */}
      <div className="topstack">
        {conn.status === 'reconnecting' && <div className="reconnect">{t('reconnecting')}</div>}
        <Toast />
        <VoiceChip />
        <RecChip />
        <PhaseChip />
        <GameHud />
        <Suspense fallback={null}><RaceHud /></Suspense>
        <Tiles />
      </div>
      <DrawBoard />
      <ChessBoard />
      <div className="dock">
        <Suspense fallback={null}>
          {panel === 'people' && <People />}
          {panel === 'chat' && <Chat />}
          {panel === 'proj' && <ProjectorPanel />}
          {panel === 'manage' && <Manage />}
          {panel === 'settings' && <Settings />}
          {panel === 'games' && <Games />}
          {panel === 'hack' && hackOn && <Hack />}
        </Suspense>
      </div>
      <Toolbar />
      {(projFull || focus) && <Suspense fallback={null}><ProjectorOverlay /></Suspense>}
      {camPreview && <Suspense fallback={null}><CamPreview /></Suspense>}
    </div>
  );
}
