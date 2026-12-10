// من يسمع من: جلسات خاصة (مربعات) + صوت عام أو محيطي يختاره المدير. يُرجع 0..1.
import type { Voice } from './store';

type P = { x: number; z: number };
const fall = (d: number, full: number, end: number) => (d <= full ? 1 : d >= end ? 0 : 1 - (d - full) / (end - full));

export function hearGain(v: Voice, meId: string, me: P, themId: string, them: P): number {
  const kind = (id?: string) => v.zones.find((z) => z.id === id)?.kind;
  const zm = v.in[meId], zt = v.in[themId], d = Math.hypot(me.x - them.x, me.z - them.z);
  if (v.call) return themId === v.call ? 1 : v.mode === 'near' ? fall(d, 4, 14) : 1; // نداء المدير: الجلسات ملغاة وهو مسموع للكل
  if (kind(zt) === 'private') return zm === zt ? 1 : 0;        // المتكلم في جلسة خاصة: يسمعه من معه فقط
  if (kind(zm) === 'private') return 0;                         // أنا في جلسة خاصة: لا أسمع من خارجها
  if (kind(zt) === 'stage') return 1;                           // المتكلم على المنصة: يسمعه كل من ليس في جلسة خاصة
  if (kind(zt) === 'near') return zm === zt ? 1 : fall(d, 2, 6); // طاولة: يسمعها القريب فقط
  return v.mode === 'near' ? fall(d, 4, 14) : 1;                // محيطي: كامل حتى 4م ويختفي عند 14م
}
