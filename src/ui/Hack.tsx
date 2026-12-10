import { useState } from 'react';
import { useGame, type HackTeam } from '../store';
import { hk } from '../net';
import { exportUrl, importRoster } from '../api';
import { useT, type Key } from '../i18n';
import Icon, { PanelHead } from './Icon';
import { clock, useNow } from './hackTime';

type Tab = 'teams' | 'day' | 'judge' | 'admin';
const stop = (e: React.KeyboardEvent) => e.stopPropagation(); // حروف الكتابة لا تحرّك الشخصية
const lines = (s: string) => s.split('\n').map((l) => l.split(/[,،]/).map((x) => x.trim())).filter((l) => l[0]);
function Teams({ staff, owner, insider }: { staff: boolean; owner: boolean; insider: boolean }) {
  const t = useT();
  const h = useGame((s) => s.hack), players = useGame((s) => s.players), roomCode = useGame((s) => s.roomCode), notify = useGame((s) => s.notify);
  const mine = h.teams.find((x) => x.id === h.myTeam);
  const [code, setCode] = useState(''), [title, setTitle] = useState(mine?.sub?.title ?? ''), [url, setUrl] = useState(mine?.sub?.url ?? ''), [name, setName] = useState('');
  const copy = (tm: HackTeam) => navigator.clipboard.writeText(`${location.origin}/?code=${roomCode}&team=${tm.code}`).then(() => notify(t('copied'))).catch(() => {});
  const board = [...h.teams].sort((a, b) => b.points - a.points);
  return (
    <>
      {mine ? (
        <div className="hk-card mine">
          <div className="hk-h"><b>{mine.name}</b><button className="pill sm" onClick={() => void copy(mine)} title={t('hk_copy_team')}><Icon n="link" size={15} /><span dir="ltr">{mine.code}</span></button></div>
          <small className="mg-hint">{mine.members.map((id) => players[id]?.name).filter(Boolean).join('، ')}</small>
          <div className="mg-row2">
            <button className="bigbtn gold" onClick={() => hk('goteam')}><Icon n="flag" size={18} />{t('hk_goteam')}</button>
            <button className={'bigbtn' + (mine.help ? ' on' : '')} aria-pressed={!!mine.help} onClick={() => hk('help', { v: mine.help ? 0 : 1 })}><Icon n="hand" size={18} />{t(mine.help ? 'hk_help_on' : 'hk_help')}</button>
          </div>
          <input className="mg-in wide" value={title} maxLength={60} placeholder={t('hk_sub_title')} onChange={(e) => setTitle(e.target.value)} onKeyDown={stop} />
          <input className="mg-in wide" value={url} maxLength={300} dir="ltr" placeholder="https://" onChange={(e) => setUrl(e.target.value)} onKeyDown={stop} />
          <button className="bigbtn" disabled={!/^https?:\/\/\S+$/.test(url.trim())} onClick={() => hk('submit', { title, url: url.trim() })}><Icon n="doc" size={18} />{t(mine.sub ? 'hk_sub_update' : 'hk_sub_send')}</button>
          {mine.sub && <small className="mg-hint">✓ {t('hk_sub_done', { n: mine.sub.by })}</small>}
        </div>
      ) : !staff && h.teams.length > 0 && (
        <div className="hk-card">
          <b>{t('hk_no_team')}</b>
          <div className="mg-row2"><input className="mg-in" value={code} maxLength={4} dir="ltr" placeholder={t('hk_team_code')} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={stop} /><button className="bigbtn gold" disabled={code.length < 4} onClick={() => hk('join_team', { code })}>{t('hk_join')}</button></div>
        </div>
      )}
      {owner && <div className="mg-row2"><input className="mg-in" value={name} maxLength={24} placeholder={t('hk_team_name')} onChange={(e) => setName(e.target.value)} onKeyDown={stop} /><button className="bigbtn" onClick={() => { hk('team_add', { name }); setName(''); }}>{t('hk_team_add')}</button></div>}
      {h.teams.length === 0 && <div className="empty"><Icon n="people" size={28} /><p>{t(staff ? 'hk_empty_staff' : 'hk_empty')}</p></div>}
      <div className="mg-list">
        {board.map((tm) => (
          <div key={tm.id} className={'hk-team' + (tm.id === h.myTeam ? ' me' : '')}>
            <div className="hk-h">
              <b>{tm.help ? '✋ ' : ''}{tm.name}</b>
              <span className="hk-meta">{tm.sub && <a href={tm.sub.url} target="_blank" rel="noopener noreferrer" title={tm.sub.title}>✓ {t('hk_project')}</a>}<i>{tm.members.length}/{h.maxSize}</i><i className="pts">{tm.points} {t('hk_pts')}</i></span>
            </div>
            {!mine && !staff && h.open && <button className="pill sm ok" disabled={tm.members.length >= h.maxSize} onClick={() => hk('join_team', { team: tm.id })}>{t('hk_join')}</button>}
            {insider && <div className="hk-acts">
              <button className="pill sm" onClick={() => hk('goteam', { team: tm.id })}>{t('hk_visit')}</button>
              {tm.help > 0 && <button className="pill sm ok" onClick={() => hk('help_done', { team: tm.id })}>{t('hk_help_done')}</button>}
              {staff && <><button className="pill sm" onClick={() => hk('points', { team: tm.id, d: 10 })}>+10</button><button className="pill sm" onClick={() => hk('points', { team: tm.id, d: -10 })}>−10</button>
                <button className="pill sm" onClick={() => hk('move', { team: tm.id, to: 'stage' })}>{t('hk_to_stage')}</button><button className="pill sm" onClick={() => hk('move', { team: tm.id, to: 'team' })}>{t('hk_to_zone')}</button>
                <button className="pill sm" onClick={() => void copy(tm)}><span dir="ltr">{tm.code}</span></button></>}
              {owner && <button className="pill sm no" onClick={() => { if (confirm(t('hk_del_q', { n: tm.name }))) hk('team_del', { team: tm.id }); }}>{t('hk_del')}</button>}
              <input className="mg-in wide" defaultValue={tm.note} maxLength={300} placeholder={t('hk_note')} onBlur={(e) => { if (e.target.value !== tm.note) hk('note', { team: tm.id, text: e.target.value }); }} onKeyDown={stop} />
            </div>}
          </div>
        ))}
      </div>
    </>
  );
}

function Day({ staff, owner }: { staff: boolean; owner: boolean }) {
  const t = useT();
  const h = useGame((s) => s.hack), skew = useGame((s) => s.hackSkew);
  const now = useNow(h.cur >= 0) + skew;
  const [ph, setPh] = useState(h.phases.map((p) => `${p.title}, ${p.mins}`).join('\n')), [ann, setAnn] = useState(''), [q, setQ] = useState(''), [opts, setOpts] = useState('');
  const total = h.poll ? h.poll.counts.reduce((a, b) => a + b, 0) : 0;
  return (
    <>
      <div className="hk-card">
        <b>{t('hk_schedule')}</b>
        {h.phases.length === 0 && <small className="mg-hint">{t('hk_no_phases')}</small>}
        {h.phases.map((p, i) => (
          <div key={i} className={'sw-row' + (i === h.cur ? ' cur' : '')}>
            <span>{i === h.cur ? '▶ ' : ''}{p.title}</span>
            {i === h.cur ? <b className="hk-clock" dir="ltr">{clock(h.endsAt - now)}</b> : owner ? <button className="pill sm" onClick={() => hk('phase', { i })}>{t('hk_start')} · {p.mins}{t('hk_min')}</button> : <i>{p.mins}{t('hk_min')}</i>}
          </div>
        ))}
        {owner && <>
          {h.cur >= 0 && <button className="bigbtn" onClick={() => hk('phase', { i: -1 })}>{t('hk_phase_stop')}</button>}
          <textarea className="mg-in wide hk-ta" value={ph} placeholder={t('hk_phases_ph')} onChange={(e) => setPh(e.target.value)} onKeyDown={stop} />
          <button className="bigbtn" onClick={() => hk('phases', { list: lines(ph).map(([title, mins]) => ({ title, mins })) })}>{t('hk_save')}</button>
        </>}
      </div>
      <div className="hk-card">
        <b>{t('hk_ann')}</b>
        {h.ann ? <p className="hk-ann">{h.ann.text}</p> : <small className="mg-hint">{t('hk_no_ann')}</small>}
        {staff && <div className="mg-row2"><input className="mg-in" value={ann} maxLength={200} placeholder={t('hk_ann_ph')} onChange={(e) => setAnn(e.target.value)} onKeyDown={stop} /><button className="bigbtn gold" disabled={!ann.trim()} onClick={() => { hk('ann', { text: ann }); setAnn(''); }}>{t('send')}</button></div>}
      </div>
      <div className="hk-card">
        <b>{t('hk_poll')}</b>
        {h.poll ? <>
          <p className="hk-ann">{h.poll.q}</p>
          {h.poll.opts.map((o, i) => (
            <button key={i} className={'hk-opt' + (h.poll!.mine === i ? ' sel' : '')} disabled={!h.poll!.open} aria-pressed={h.poll!.mine === i} onClick={() => hk('vote', { i })}>
              <i style={{ inlineSize: (total ? (h.poll!.counts[i] / total) * 100 : 0) + '%' }} /><span>{o}</span><b>{h.poll!.counts[i]}</b>
            </button>
          ))}
          {!h.poll.open && <small className="mg-hint">{t('hk_poll_closed')}</small>}
          {staff && <div className="mg-row2">{h.poll.open && <button className="bigbtn" onClick={() => hk('poll_close')}>{t('hk_poll_close')}</button>}<button className="bigbtn" onClick={() => hk('poll_close', { clear: 1 })}>{t('hk_poll_clear')}</button></div>}
        </> : <small className="mg-hint">{t('hk_no_poll')}</small>}
        {staff && !h.poll && <>
          <input className="mg-in wide" value={q} maxLength={120} placeholder={t('hk_poll_q')} onChange={(e) => setQ(e.target.value)} onKeyDown={stop} />
          <textarea className="mg-in wide hk-ta" value={opts} placeholder={t('hk_poll_opts')} onChange={(e) => setOpts(e.target.value)} onKeyDown={stop} />
          <button className="bigbtn gold" disabled={!q.trim() || opts.split('\n').filter((x) => x.trim()).length < 2} onClick={() => { hk('poll', { q, opts: opts.split('\n') }); setQ(''); setOpts(''); }}>{t('hk_poll_start')}</button>
        </>}
      </div>
    </>
  );
}

function Judge({ owner }: { owner: boolean }) {
  const t = useT();
  const h = useGame((s) => s.hack);
  const [cr, setCr] = useState(h.criteria.map((c) => `${c.name}, ${c.w}`).join('\n'));
  const [draft, setDraft] = useState<Record<number, number[]>>({});
  const vals = (id: number) => draft[id] ?? h.myScores?.[id] ?? h.criteria.map(() => 0);
  return (
    <>
      <div className="hk-card">
        <b>{t('hk_criteria')}</b>
        <div className="hk-crit">{h.criteria.map((c) => <span key={c.name} className="chip">{c.name} ×{c.w}</span>)}</div>
        {owner && <>
          <textarea className="mg-in wide hk-ta" value={cr} placeholder={t('hk_criteria_ph')} onChange={(e) => setCr(e.target.value)} onKeyDown={stop} />
          <button className="bigbtn" onClick={() => { if (confirm(t('hk_criteria_q'))) hk('criteria', { list: lines(cr).map(([name, w]) => ({ name, w })) }); }}>{t('hk_save')}</button>
        </>}
      </div>
      {h.myScores && !h.published && h.teams.map((tm) => (
        <div key={tm.id} className="hk-card">
          <div className="hk-h"><b>{tm.name}</b>{tm.sub && <a href={tm.sub.url} target="_blank" rel="noopener noreferrer">{tm.sub.title}</a>}</div>
          {h.criteria.map((c, i) => (
            <label key={c.name} className="sw-row"><span>{c.name}</span>
              <span className="hk-range"><input type="range" min={0} max={10} step={1} value={vals(tm.id)[i] ?? 0} onChange={(e) => setDraft({ ...draft, [tm.id]: vals(tm.id).map((v, k) => (k === i ? Number(e.target.value) : v)) })} /><b>{vals(tm.id)[i] ?? 0}</b></span>
            </label>
          ))}
          <button className={'bigbtn' + (draft[tm.id] ? ' gold' : '')} disabled={!draft[tm.id]} onClick={() => { hk('score', { team: tm.id, vals: vals(tm.id) }); const d = { ...draft }; delete d[tm.id]; setDraft(d); }}>{t(h.myScores?.[tm.id] && !draft[tm.id] ? 'hk_scored' : 'hk_score_save')}</button>
        </div>
      ))}
      <div className="hk-card">
        <div className="hk-h"><b><Icon n="trophy" size={18} /> {t('hk_results')}</b>{owner && <button className={'pill sm ' + (h.published ? 'ok' : 'no')} aria-pressed={h.published} onClick={() => hk('publish', { v: !h.published })}>{t(h.published ? 'hk_published' : 'hk_publish')}</button>}</div>
        {h.results ? h.results.map((r, i) => <div key={r.team} className="sw-row"><span>{i + 1}. {r.name}</span><b dir="ltr">{r.score.toFixed(2)}{owner ? ` (${r.judges})` : ''}</b></div>) : <small className="mg-hint">{t('hk_results_wait')}</small>}
      </div>
    </>
  );
}

const KIND_KEY: Record<string, Key> = { '': 'hk_kind_none', judge: 'hk_kind_judge', mentor: 'hk_kind_mentor' };
function Admin({ owner }: { owner: boolean }) {
  const t = useT();
  const h = useGame((s) => s.hack), players = useGame((s) => s.players), notify = useGame((s) => s.notify);
  const [n, setN] = useState(Math.max(2, h.teams.length)), [ros, setRos] = useState('');
  const users = Object.values(players).filter((p) => p.role === 'user');
  const tid = (id: string) => h.teams.find((x) => x.members.includes(id))?.id ?? 0;
  return (
    <>
      {owner && <div className="hk-card">
        <div className="sw-row"><span><Icon n="people" size={18} />{t('hk_teams_n')}</span><div className="stepper"><button aria-label="−" disabled={n <= 1} onClick={() => setN(n - 1)}>−</button><b>{n}</b><button aria-label="+" disabled={n >= 45} onClick={() => setN(n + 1)}>+</button></div></div>
        <div className="sw-row"><span><Icon n="people" size={18} />{t('hk_max')}</span><div className="stepper"><button aria-label="−" disabled={h.maxSize <= 1} onClick={() => hk('maxsize', { n: h.maxSize - 1 })}>−</button><b>{h.maxSize}</b><button aria-label="+" disabled={h.maxSize >= 12} onClick={() => hk('maxsize', { n: h.maxSize + 1 })}>+</button></div></div>
        <button className="bigbtn gold" onClick={() => hk('auto', { n })}>{t('hk_auto')}</button>
        <div className="sw-row"><span><Icon n="unlock" size={18} />{t('hk_open')}</span><button className={'pill ' + (h.open ? 'ok' : 'no')} aria-pressed={h.open} onClick={() => hk('open', { v: !h.open })}>{h.open ? t('allowed') : t('blocked')}</button></div>
        <textarea className="mg-in wide hk-ta" value={ros} placeholder={t('hk_roster_ph')} onChange={(e) => setRos(e.target.value)} onKeyDown={stop} />
        <button className="bigbtn" disabled={!ros.trim()} onClick={() => importRoster(ros).then((k) => { notify(t('hk_roster_ok', { n: String(k) })); setRos(''); }).catch((e) => notify((e as Error).message, 'warn'))}><Icon n="doc" size={18} />{t('hk_roster')}</button>
      </div>}
      <div className="hk-card">
        <b>{t('hk_reports')}</b>
        <div className="hk-acts">{(['attendance', 'teams', 'results', 'log'] as const).map((k) => <a key={k} className="pill sm" href={exportUrl(k)} download>{t(('hk_x_' + k) as Key)}</a>)}</div>
        <small className="mg-hint">{t('hk_reports_hint')}</small>
      </div>
      <div className="mg-list">
        {users.map((p) => (
          <div key={p.id} className="mg-user hk-user">
            <div className="mg-nm">{p.name}</div>
            <div className="mg-btns">
              <select className="mg-in" value={tid(p.id)} aria-label={t('hk_team')} onChange={(e) => hk('assign', { id: p.id, team: Number(e.target.value) })}><option value={0}>{t('hk_none')}</option>{h.teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              {owner && <select className="mg-in" value={h.kinds[p.id] ?? ''} aria-label={t('hk_kind')} onChange={(e) => hk('kind', { id: p.id, v: e.target.value })}>{['', 'judge', 'mentor'].map((k) => <option key={k} value={k}>{t(KIND_KEY[k])}</option>)}</select>}
              <button className="pill sm" title={t('hk_to_stage')} onClick={() => hk('move', { id: p.id, to: 'stage' })}>{t('hk_to_stage')}</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** لوحة الهاكاثون: الفرق، اليوم (الجدول والإعلانات والتصويت)، التحكيم، والإدارة */
export default function Hack() {
  const t = useT();
  const role = useGame((s) => s.role), kind = useGame((s) => s.hack.kinds[s.myId] ?? '');
  const staff = role !== 'user', owner = role === 'owner';
  const [tab, setTab] = useState<Tab>('teams');
  const tabs: Tab[] = staff ? ['teams', 'day', 'judge', 'admin'] : ['teams', 'day', 'judge'];
  return (
    <div className="panel manage hack">
      <PanelHead icon="flag" title={t('hk_title')} />
      <div className="seg sm hk-tabs">{tabs.map((x) => <button key={x} className={tab === x ? 'sel' : ''} aria-pressed={tab === x} onClick={() => setTab(x)}>{t(('hk_tab_' + x) as Key)}</button>)}</div>
      <div className="mg-body">
        {tab === 'teams' && <Teams staff={staff} owner={owner} insider={staff || !!kind} />}
        {tab === 'day' && <Day staff={staff} owner={owner} />}
        {tab === 'judge' && <Judge owner={owner} />}
        {tab === 'admin' && staff && <Admin owner={owner} />}
      </div>
    </div>
  );
}
