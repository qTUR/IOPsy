import { useGame, type Role } from '../store';
import { act, adminAct, sendHand } from '../net';
import { trackRefs } from '../media';
import { useT, type Key } from '../i18n';
import { useUI } from './uiStore';
import Icon, { PanelHead, type IconName } from './Icon';

const ROLE_KEY: Record<Role, Key> = { owner: 'role_owner', mod: 'role_mod', user: 'role_user' };

function Act({ ic, title, onClick, danger }: { ic: IconName; title: string; onClick: () => void; danger?: boolean }) {
  return <button className={danger ? 'danger' : ''} title={title} aria-label={title} onClick={onClick}><Icon n={ic} size={17} /></button>;
}

export default function People() {
  const t = useT();
  const { players, myId, role } = useGame();
  const speaking = useGame((s) => s.media.speaking), micOn = useGame((s) => s.media.micOn);
  useGame((s) => s.media.v);
  const setDmTo = useUI((s) => s.setDmTo);
  const staff = role === 'owner' || role === 'mod';
  const list = Object.values(players).sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'mod' ? -1 : 1));
  return (
    <div className="panel people">
      <PanelHead icon="people" title={`${t('participants')} (${list.length})`} />
      <ul>
        {list.map((p) => {
          const hasCam = !!trackRefs.get(p.id)?.cam, hasScr = !!trackRefs.get(p.id)?.screen;
          const canAct = staff && p.id !== myId && (role === 'owner' ? p.role !== 'owner' : p.role === 'user');
          return (
            <li key={p.id} className={p.on ? '' : 'off'}>
              <span className={'dot' + (p.on ? '' : ' off') + (speaking[p.id] ? ' talk' : '')} />
              <span className="nm">{p.hand ? '✋ ' : ''}{p.name}{p.id === myId ? ` (${t('you')})` : ''}</span>
              <span className={'media-ic' + (micOn[p.id] ? ' live' : '')}><Icon n={micOn[p.id] ? 'mic' : 'mic-off'} size={15} />{hasCam && <Icon n="camera" size={15} />}{hasScr && <Icon n="screen" size={15} />}</span>
              <span className={'role r-' + p.role}>{t(ROLE_KEY[p.role])}</span>
              <span className="acts">
                {p.id !== myId && <Act ic="chat" title={t('dm')} onClick={() => setDmTo(p.id)} />}
                {staff && p.hand && p.id !== myId && <Act ic="hand" title={t('hand_lower')} onClick={() => sendHand(false, p.id)} />}
                {canAct && micOn[p.id] && <Act ic="mic-off" title={t('mute')} onClick={() => act('mute', { id: p.id })} />}
                {canAct && hasCam && <Act ic="camera-off" title={t('stop_cam')} onClick={() => act('stop', { id: p.id, what: 'cam' })} />}
                {canAct && hasScr && <Act ic="screen-off" title={t('stop_screen')} onClick={() => act('stop', { id: p.id, what: 'screen' })} />}
                {role === 'owner' && p.role !== 'owner' && (p.role === 'user'
                  ? <Act ic="star" title={t('promote')} onClick={() => adminAct('promote', p.id)} />
                  : <Act ic="star-on" title={t('demote')} onClick={() => adminAct('demote', p.id)} />)}
                {role === 'owner' && p.role !== 'owner' && <Act ic="kick" danger title={t('kick')} onClick={() => { if (confirm(t('confirm_kick', { n: p.name }))) adminAct('kick', p.id); }} />}
              </span>
            </li>
          );
        })}
      </ul>
      {list.length < 2 && <div className="empty"><Icon n="link" size={28} /><p>{t('people_alone')}</p></div>}
    </div>
  );
}
