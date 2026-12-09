import { useEffect, useState } from 'react';
import { useGame, live } from '../store';
import { gameAct } from '../net';
import { useT } from '../i18n';
import { serverNow } from '../projector';
import { player } from '../scene/Player';

/** عناصر عرض الغميضة فوق المشهد: ستارة العدّ، اللافتة، الحار/البارد، زر الاكتشاف */
export default function GameHud() {
  const t = useT();
  const hs = useGame((s) => s.games.hs), myId = useGame((s) => s.myId), players = useGame((s) => s.players);
  const [, tick] = useState(0);
  const [hot, setHot] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(i); }, []);
  const seeker = hs.seeker === myId, joined = hs.joined.includes(myId);
  const el = (serverNow() - hs.t0) / 1000;
  const left = Math.max(0, Math.ceil((hs.phase === 'counting' ? hs.counting : hs.hunting) - el));
  useEffect(() => {
    if (hs.phase !== 'hunting' || !seeker) return;
    let best = 99;
    for (const id of hs.joined) { if (id === myId || hs.found.includes(id)) continue; const l = live.get(id); if (l) best = Math.min(best, Math.hypot(l.x - player.pos.x, l.z - player.pos.z)); }
    setHot(best < 3.2 ? 3 : best < 8 ? 2 : best < 18 ? 1 : 0);
  });
  useEffect(() => {
    if (hs.phase !== 'hunting' || !seeker) return;
    const k = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'f' && (e.target as HTMLElement)?.tagName !== 'INPUT') gameAct('hs', 'tag'); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [hs.phase, seeker]);
  if (hs.phase === 'idle' || !joined && hs.phase !== 'over') return null;
  const sName = players[hs.seeker ?? '']?.name ?? '';
  const iAmFound = hs.found.includes(myId);
  const hiders = hs.joined.length - 1;
  return (
    <>
      {hs.phase === 'counting' && seeker && <div className="hs-curtain"><div className="hs-count">{left}</div><div className="hs-msg">{t('hs_you_seeker')}</div><div className="hs-sub">{t('hs_count_seeker', { s: String(left) })}</div></div>}
      <div className="hs-banner">
        {hs.phase === 'counting' && !seeker && <b>{t('hs_count_hider', { n: sName, s: String(left) })}</b>}
        {hs.phase === 'hunting' && seeker && <><b>{t('hs_hunting_seeker')}</b><span>{t('hs_time_left', { s: String(left) })} · {t('hs_found_count', { a: String(hs.found.length), b: String(hiders) })}</span><span className={'hot h' + hot}>{t(('hs_hot' + hot) as 'hs_hot0')}</span><button className="bigbtn on" onClick={() => gameAct('hs', 'tag')}>{t('hs_tag')}</button></>}
        {hs.phase === 'hunting' && !seeker && <><b>{iAmFound ? t('hs_found_me') : t('hs_hunting_hider', { n: sName })}</b><span>{t('hs_time_left', { s: String(left) })} · {t('hs_found_count', { a: String(hs.found.length), b: String(hiders) })}</span></>}
        {hs.phase === 'over' && hs.result && <b>{hs.result.seekerWins ? t('hs_seeker_won', { n: players[hs.result.seeker]?.name ?? '' }) : t('hs_hiders_won', { n: players[hs.result.seeker]?.name ?? '' })}</b>}
      </div>
    </>
  );
}
