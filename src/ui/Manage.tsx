import { useGame, type Perm } from '../store';
import { useState } from 'react';
import { act, hk } from '../net';
import { setBrand } from '../api';
import { inviteIcs, startRecording, stopRecording } from '../record';
import { useT, type Key } from '../i18n';
import Icon, { PanelHead, type IconName } from './Icon';

const KINDS: { w: keyof Perm; ic: IconName; off: IconName; key: Key; gkey: Key }[] = [
  { w: 'mic', ic: 'mic', off: 'mic-off', key: 'tb_mic', gkey: 'everyone_mic' },
  { w: 'cam', ic: 'camera', off: 'camera-off', key: 'tb_cam', gkey: 'everyone_cam' },
  { w: 'screen', ic: 'screen', off: 'screen-off', key: 'tb_share', gkey: 'everyone_screen' },
];

/** لوحة إدارة الوسائط (للمدير والمشرفين): كتم الجميع + تقييد الميكروفون/الكاميرا/المشاركة */
export default function Manage() {
  const t = useT();
  const { players, myId, role, gperm, voice, focus, rec, brand, roomCode, notify } = useGame();
  const [when, setWhen] = useState(''), [bn, setBn] = useState(brand?.name ?? ''), [bc, setBc] = useState(brand?.color ?? '#e3b45a'), [logo, setLogo] = useState(brand?.logo ?? '');
  const toggleRec = async () => { if (rec) return stopRecording(); if (await startRecording(() => act('rec', { v: false }))) act('rec', { v: true }); };
  const invite = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([inviteIcs(new Date(when), `${location.origin}/?code=${roomCode}`, bn || 'IOPsy')], { type: 'text/calendar' })); a.download = 'IOPsy.ics'; a.click(); };
  const pickLogo = (f?: File) => { if (!f) return; const i = new Image(); i.onload = () => { const k = Math.min(1, 256 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); setLogo(c.toDataURL('image/png')); URL.revokeObjectURL(i.src); }; i.src = URL.createObjectURL(f); };
  const saveBrand = (clear = false) => { if (clear) { setBn(''); setLogo(''); } setBrand(clear ? { name: '', color: bc, logo: '' } : { name: bn, color: bc, logo }).then(() => notify(t('brand_saved'))).catch((e) => notify((e as Error).message, 'warn')); };
  const hackOn = useGame((s) => s.hack.on);
  const gcap = voice.zones.find((z) => z.id === 'group')?.cap ?? 6;
  const targets = Object.values(players).filter((p) => p.id !== myId && (role === 'owner' ? p.role !== 'owner' : p.role === 'user'));
  return (
    <div className="panel manage">
      <PanelHead icon="shield" title={t('mng_title')} />
      <div className="mg-body">
        <button className={'bigbtn focusbtn' + (focus ? ' on' : '')} aria-pressed={focus} onClick={() => act('focus', { v: !focus })}><Icon n="expand" size={18} />{t(focus ? 'focus_end' : 'focus_start')}</button>
        <button className="bigbtn" onClick={() => act('muteall')}><Icon n="mic-off" size={18} />{t('mute_all')}</button>
        <div className="mg-sec">
          {KINDS.map((k) => (
            <div key={k.w} className="sw-row">
              <span><Icon n={k.ic} size={18} />{t(k.gkey)}</span>
              <button className={'pill ' + (gperm[k.w] ? 'ok' : 'no')} aria-pressed={gperm[k.w]} onClick={() => act('perm', { id: 'all', what: k.w, v: !gperm[k.w] })}>{gperm[k.w] ? t('allowed') : t('blocked')}</button>
            </div>
          ))}
        </div>
        {role === 'owner' && <div className="mg-sec">
          <div className="sw-row"><span><Icon n="flag" size={18} />{t('session_type')}</span>
            <div className="seg sm">{[false, true].map((v) => <button key={String(v)} className={hackOn === v ? 'sel' : ''} aria-pressed={hackOn === v} onClick={() => hk('mode', { v })}>{t(v ? 'mode_hack' : 'mode_meet')}</button>)}</div>
          </div>
          <div className="sw-row"><span><Icon n="unlock" size={18} />{t('call_all')}</span>
            <div className="seg sm call">{[false, true].map((v) => <button key={String(v)} className={!!voice.call === v ? 'sel' : ''} aria-pressed={!!voice.call === v} onClick={() => act('callall', { v })}>{t(v ? 'call_on' : 'call_off')}</button>)}</div>
          </div>
          <div className="sw-row"><span><Icon n="sound-on" size={18} />{t('voice_mode')}</span>
            <div className="seg sm">{(['global', 'near'] as const).map((v) => <button key={v} className={voice.mode === v ? 'sel' : ''} aria-pressed={voice.mode === v} onClick={() => act('voice', { v })}>{t(v === 'near' ? 'voice_near' : 'voice_global')}</button>)}</div>
          </div>
          <div className="sw-row"><span><Icon n="people" size={18} />{t('group_cap')}</span>
            <div className="stepper"><button aria-label="−" disabled={gcap <= 2} onClick={() => act('groupcap', { n: gcap - 1 })}>−</button><b>{gcap}</b><button aria-label="+" disabled={gcap >= 12} onClick={() => act('groupcap', { n: gcap + 1 })}>+</button></div>
          </div>
        </div>}
        {role === 'owner' && <div className="mg-sec">
          <button className={'bigbtn recbtn' + (rec ? ' on' : '')} aria-pressed={rec} onClick={() => void toggleRec()}><Icon n={rec ? 'stop' : 'film'} size={18} />{t(rec ? 'rec_stop' : 'rec_start')}</button>
          <div className="sw-row"><span><Icon n="link" size={18} />{t('invite_when')}</span><input className="mg-in" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></div>
          <button className="bigbtn" disabled={!when} onClick={invite}><Icon n="doc" size={18} />{t('invite_ics')}</button>
          <small className="mg-hint">{t('invite_hint')}</small>
        </div>}
        {role === 'owner' && <div className="mg-sec brandsec">
          <div className="sw-row"><span><Icon n="flag" size={18} />{t('brand_title')}</span><input className="mg-color" type="color" value={bc} onChange={(e) => setBc(e.target.value)} aria-label={t('brand_color')} /></div>
          <input className="mg-in wide" value={bn} maxLength={40} placeholder={t('brand_name')} onChange={(e) => setBn(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
          <label className="bigbtn filebtn"><Icon n="doc" size={18} />{logo ? t('brand_logo_change') : t('brand_logo')}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pickLogo(e.target.files?.[0])} /></label>
          <div className="mg-row2"><button className="bigbtn gold" disabled={!bn.trim()} onClick={() => saveBrand()}>{t('brand_save')}</button>{brand && <button className="bigbtn" onClick={() => saveBrand(true)}>{t('brand_clear')}</button>}</div>
        </div>}
        <div className="mg-list">
          {targets.length === 0 && <div className="empty"><Icon n="people" size={28} /><p>{t('mng_empty')}</p></div>}
          {targets.map((p) => (
            <div key={p.id} className="mg-user">
              <div className="mg-nm">{p.name}</div>
              <div className="mg-btns">
                {KINDS.map((k) => (
                  <button key={k.w} className={'pill sm ' + (p.perm[k.w] ? 'ok' : 'no')} title={t(k.key)} aria-label={t(k.key)} aria-pressed={p.perm[k.w]} onClick={() => act('perm', { id: p.id, what: k.w, v: !p.perm[k.w] })}><Icon n={p.perm[k.w] ? k.ic : k.off} size={17} /></button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
