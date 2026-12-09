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
  const { players, myId, role, gperm } = useGame();
  const targets = Object.values(players).filter((p) => p.id !== myId && (role === 'owner' ? p.role !== 'owner' : p.role === 'user'));
  return (
    <div className="panel manage">
      <PanelHead icon="shield" title={t('mng_title')} />
      <div className="mg-body">
        <button className="bigbtn" onClick={() => act('muteall')}><Icon n="mic-off" size={18} />{t('mute_all')}</button>
        <div className="mg-sec">
          {KINDS.map((k) => (
            <div key={k.w} className="sw-row">
              <span><Icon n={k.ic} size={18} />{t(k.gkey)}</span>
              <button className={'pill ' + (gperm[k.w] ? 'ok' : 'no')} aria-pressed={gperm[k.w]} onClick={() => act('perm', { id: 'all', what: k.w, v: !gperm[k.w] })}>{gperm[k.w] ? t('allowed') : t('blocked')}</button>
            </div>
          ))}
        </div>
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
