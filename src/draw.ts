import { create } from 'zustand';

export type Stroke = { c: string; w: number; pts: number[] };
/** لوحة الرسم المشتركة لجلسة القروب؛ الخادم يرسلها لمن داخل الجلسة فقط */
export const useDraw = create<{ strokes: Stroke[]; by: string; word: string }>(() => ({ strokes: [], by: '', word: '' }));
(window as unknown as { __draw: unknown }).__draw = useDraw;

export function onDraw(m: { a: string; strokes?: Stroke[]; s?: Stroke; by?: string | null; word?: string }) {
  switch (m.a) {
    case 'init': useDraw.setState({ strokes: m.strokes ?? [], by: m.by ?? '', word: '' }); break;
    case 's': if (m.s) useDraw.setState((d) => ({ strokes: [...d.strokes, m.s!] })); break;
    case 'clear': useDraw.setState({ strokes: [] }); break;
    case 'by': useDraw.setState({ strokes: [], by: m.by ?? '', word: '' }); break;
    case 'word': useDraw.setState({ word: m.word ?? '' }); break;
  }
}
