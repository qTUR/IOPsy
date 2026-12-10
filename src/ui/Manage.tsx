import { useGame, type Perm } from '../store';
import { act } from '../net';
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
  const { players, myId, role, gperm, voice, focus } = useGame();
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
