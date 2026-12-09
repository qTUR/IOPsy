import { useGame } from '../store';
import { gameAct } from '../net';
import { useT } from '../i18n';
import Icon, { PanelHead } from './Icon';

/** لوحة الألعاب: السيجة + الغميضة */
export default function Games() {
  const t = useT();
  const { games, myId, players, role } = useGame();
  const siga = games.siga, hs = games.hs;
  const seat = siga ? siga.seats.indexOf(myId) : -1;
  const joined = hs.joined.includes(myId);
  const race = games.race, inRace = race.joined.includes(myId);
  const staff = role === 'owner' || role === 'mod';
  const nm = (id: string | null) => (id ? players[id]?.name ?? '' : '');
  const canStart = hs.phase === 'idle' && hs.joined.length >= 2 && (staff || joined);
  return (
    <div className="panel gamesp">
      <PanelHead icon="games" title={t('games_title')} />
      <div className="gm-body">
        {/* السيجة */}
        <section className="gm-card">
          <h3><Icon n="stone" size={20} />{t('siga_name')}</h3>
          <p>{t('siga_desc')}</p>
          {siga && (
            <>
              <div className="gm-seats">
                {[0, 1].map((k) => (
                  <div key={k} className={'gm-seat s' + k + (siga.turn === k + 1 && siga.status === 'playing' ? ' turn' : '')}>
                    <i className={'stone ' + (k ? 'dark' : 'light')} />
                    <span>{siga.seats[k] ? nm(siga.seats[k]) || siga.names[k] : <button onClick={() => gameAct('siga', 'join')} disabled={seat >= 0}>{t(k ? 'sit_black' : 'sit_white')}</button>}</span>
                  </div>
                ))}
              </div>
              {siga.status === 'waiting' && <p className="note sm">{t('siga_wait')}</p>}
              {siga.status === 'playing' && <p className="gm-status">{siga.turn === seat + 1 ? (siga.cont != null ? t('siga_continue') : t('siga_your_turn')) : t('siga_their_turn', { n: siga.names[siga.turn - 1] })}</p>}
              {siga.status === 'over' && <p className="gm-status win"><Icon n="trophy" size={18} />{siga.winner ? t('siga_won', { n: siga.names[siga.winner - 1] }) : t('siga_draw')}</p>}
              {seat >= 0 && siga.status === 'over' && <button className="bigbtn" onClick={() => gameAct('siga', 'again')}>{t('siga_again')}</button>}
              {seat >= 0 && <button className="bigbtn" onClick={() => gameAct('siga', 'leave')}>{t('stand_up')}</button>}
              {seat < 0 && siga.status === 'playing' && <p className="note sm">{t('siga_spectating')}</p>}
              <p className="note sm">{t('siga_rules')}</p>
            </>
          )}
        </section>

        {/* الغميضة */}
        <section className="gm-card">
          <h3><Icon n="eye-off" size={20} />{t('hs_name')}</h3>
          <p>{t('hs_desc')}</p>
          <div className="gm-joined"><b>{t('hs_players', { n: String(hs.joined.length) })}</b>{hs.joined.map((id) => <span key={id} className={'chip' + (id === hs.seeker ? ' seeker' : '') + (hs.found.includes(id) ? ' found' : '')}>{id === hs.seeker ? <Icon n="search" size={13} /> : hs.found.includes(id) ? <Icon n="check" size={13} /> : null}{nm(id)}</span>)}</div>
          {hs.phase === 'idle' && !joined && <button className="bigbtn" onClick={() => gameAct('hs', 'join')}>{t('hs_join')}</button>}
          {hs.phase === 'idle' && joined && <button className="bigbtn" onClick={() => gameAct('hs', 'leave')}>{t('hs_leave')}</button>}
          {hs.phase === 'idle' && <button className="bigbtn on" disabled={!canStart} onClick={() => gameAct('hs', 'start')}><Icon n="play" size={16} flip />{t('hs_start')}</button>}
          {hs.phase === 'idle' && hs.joined.length < 2 && <p className="note sm">{t('hs_need')}</p>}
          {hs.phase !== 'idle' && joined && hs.phase !== 'over' && <button className="bigbtn" onClick={() => gameAct('hs', 'leave')}>{t('hs_leave')}</button>}
        </section>

        {/* سباق الهجن */}
        <section className="gm-card">
          <h3><Icon n="flag" size={20} />{t('race_name')}</h3>
          <p>{t('race_desc')}</p>
          <div className="gm-joined"><b>{t('race_players', { n: String(race.joined.length) })}</b>{race.joined.map((id) => <span key={id} className="chip">{nm(id)}</span>)}</div>
          {race.phase === 'idle' && !inRace && <button className="bigbtn" onClick={() => gameAct('race', 'join')}>{t('race_join')}</button>}
          {race.phase === 'idle' && inRace && <button className="bigbtn" onClick={() => gameAct('race', 'leave')}>{t('race_leave')}</button>}
          {race.phase === 'idle' && <button className="bigbtn on" disabled={race.joined.length < 2 || !(staff || inRace)} onClick={() => gameAct('race', 'start')}><Icon n="play" size={16} flip />{t('race_start')}</button>}
          {race.phase === 'idle' && race.joined.length < 2 && <p className="note sm">{t('race_need')}</p>}
        </section>
      </div>
    </div>
  );
}
