import { create } from 'zustand';

export interface ChessState { fen: string; w: string | null; b: string | null; moves: Record<string, string[]>; last: string[] | null; over: '' | 'mate' | 'draw'; check: boolean }
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
/** شطرنج الطاولة: الخادم مرجع القواعد (chess.js) ويرسل الحركات المسموحة */
export const useChess = create<ChessState>(() => ({ fen: START_FEN, w: null, b: null, moves: {}, last: null, over: '', check: false }));
(window as unknown as { __chess: unknown }).__chess = useChess;

/** 64 خانة من a8 إلى h1؛ حرف كبير = أبيض */
export function cells(fen: string): (string | null)[] {
  const out: (string | null)[] = [];
  for (const ch of fen.split(' ')[0]) { if (ch === '/') continue; if (ch >= '1' && ch <= '8') for (let i = 0; i < +ch; i++) out.push(null); else out.push(ch); }
  return out;
}
export const sqName = (i: number) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
// \uFE0E يمنع عرض البيدق كإيموجي على الجوال
export const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟\uFE0E' };
