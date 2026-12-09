import { useEffect, useState } from 'react';
import { useGame } from '../store';
import { cells, GLYPH, sqName, useChess } from '../chess';
import { sendChess } from '../net';
import { useT } from '../i18n';
import Icon from './Icon';

/** لعب الشطرنج لمن على الطاولة: الأبيض أول جالس، والخادم يتحقق من كل حركة */
export default function ChessBoard() {
  const t = useT();
  const atTable = useGame((s) => s.voice.in[s.myId] === 'table'), myId = useGame((s) => s.myId);
  const c = useChess();
  const oppName = useGame((s) => s.players[(c.w === myId ? c.b : c.w) ?? '']?.name);
  const [open, setOpen] = useState(false), [sel, setSel] = useState<string | null>(null);
  useEffect(() => { if (!atTable) setOpen(false); }, [atTable]);
  useEffect(() => setSel(null), [c.fen]);
  if (!atTable) return null;
  if (!open) return <button className="drawbtn" onClick={() => setOpen(true)}><Icon n="games" size={17} />{t('chess_open')}</button>;
  const side = c.w === myId ? 'w' : c.b === myId ? 'b' : null, turn = c.fen.split(' ')[1], myTurn = !!side && side === turn && !c.over && !!c.w && !!c.b;
  const board = cells(c.fen), order = [...Array(64).keys()]; if (side === 'b') order.reverse();
  const targets = sel ? c.moves[sel] ?? [] : [];
  const click = (sq: string) => {
    if (!myTurn) return;
    if (sel && targets.includes(sq)) { sendChess('mv', { from: sel, to: sq }); setSel(null); } else setSel(c.moves[sq] ? sq : null);
  };
  const status = c.over === 'mate' ? (turn === side ? t('chess_lost') : t('chess_won')) : c.over === 'draw' ? t('chess_draw')
    : !c.w || !c.b ? t('chess_wait') : (myTurn ? t('chess_your') : `${t('chess_their')} ${oppName ?? ''}`) + (c.check ? ` — ${t('chess_check')}` : '');
  return (
    <div className="camprev" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="cp-card chess-card">
        <div className="cp-h"><b><Icon n="games" size={18} />{t('vz_table')}</b><button onClick={() => setOpen(false)} aria-label={t('close')}><Icon n="close" /></button></div>
        <div className="draw-info">{status}</div>
        <div className="chess-grid" dir="ltr">
          {order.map((i) => { const sq = sqName(i), p = board[i]; return (
            <button key={sq} data-sq={sq} className={'chess-sq' + ((i + (i >> 3)) % 2 ? ' dk' : '') + (sel === sq ? ' sel' : '') + (c.last?.includes(sq) ? ' last' : '') + (targets.includes(sq) ? ' tg' : '')} onClick={() => click(sq)}>
              {p && <span className={p === p.toUpperCase() ? 'wp' : 'bp'}>{GLYPH[p.toLowerCase()]}</span>}
            </button>); })}
        </div>
        <div className="draw-bar"><span style={{ flex: 1 }} /><button className="draw-b" onClick={() => sendChess('reset')}>{t('chess_new')}</button></div>
      </div>
    </div>
  );
}
