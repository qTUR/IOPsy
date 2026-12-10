import { useEffect, useState } from 'react';

export const clock = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(s % 60).padStart(2, '0'); };
/** ثوانٍ تتجدد: للعدّاد */
export function useNow(on: boolean) { const [, n] = useState(0); useEffect(() => { if (!on) return; const i = setInterval(() => n((x) => x + 1), 1000); return () => clearInterval(i); }, [on]); return Date.now(); }
