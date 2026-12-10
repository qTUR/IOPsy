import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store';
import { sendChat, sendDm } from '../net';
import { useT } from '../i18n';
import { useUI } from './uiStore';
import Icon, { PanelHead } from './Icon';

const TEAM = '#team'; // وجهة الشات: فريقي فقط

export default function Chat() {
  const t = useT();
  const chat = useGame((s) => s.chat), myId = useGame((s) => s.myId), players = useGame((s) => s.players), lang = useGame((s) => s.settings.lang), myTeam = useGame((s) => s.hack.teams.find((x) => x.id === s.hack.myTeam)?.name);
  const { dmTo, setDmTo } = useUI();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat.length]);
  useEffect(() => { if (dmTo && (dmTo === TEAM ? !myTeam : !players[dmTo])) setDmTo(null); }, [dmTo, players, setDmTo, myTeam]);
  const submit = () => { const v = text.trim(); if (!v) return; if (dmTo === TEAM) sendChat(v, true); else if (dmTo) sendDm(dmTo, v); else sendChat(v); setText(''); };
  const fmt = (ts: number) => new Date(ts).toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  const others = Object.values(players).filter((p) => p.id !== myId);
  return (
    <div className="panel chatp">
      <PanelHead icon="chat" title={t('chat_title')} />
      <div className="log">
        {chat.length === 0 && <div className="empty"><Icon n="chat" size={28} /><p>{t('chat_empty')}</p></div>}
        {chat.map((m, i) => (
          <div key={i} className={'msg' + (m.id === myId ? ' mine' : '') + (m.dm || m.team ? ' dm' : '')}>
            <div className="mh"><b>{m.name}</b>{m.dm && <span className="lock"><Icon n="lock" size={12} />{m.id === myId ? m.dm.toName : t('private')}</span>}{m.team && <span className="lock"><Icon n="lock" size={12} />{myTeam}</span>}<small>{fmt(m.ts)}</small></div>
            <div dir="auto" className="mt">{m.text}</div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <select className={'dmsel' + (dmTo ? ' dm' : '')} value={dmTo ?? ''} onChange={(e) => setDmTo(e.target.value || null)} aria-label={t('to_all')}>
        <option value="">{t('to_all')}</option>
        {myTeam && <option value={TEAM}>{t('to_team', { n: myTeam })}</option>}
        {others.map((p) => <option key={p.id} value={p.id}>{t('to_user', { n: p.name })}</option>)}
      </select>
      <div className="row">
        <input value={text} maxLength={300} placeholder={t('chat_ph')} dir="auto" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') submit(); }} />
        <button onClick={submit} title={t('send')} aria-label={t('send')} disabled={!text.trim()}><Icon n="send" size={20} flip /></button>
      </div>
    </div>
  );
}
