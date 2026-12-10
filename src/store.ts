import { create } from 'zustand';
import { DEFAULT_LOOK, DEFAULT_LOOK_F, Look } from './scene/avatarBuilder';

export type Role = 'owner' | 'mod' | 'user';
export type Perm = { mic: boolean; cam: boolean; screen: boolean };
export interface Remote { id: string; name: string; look: Look; role: Role; on: boolean; perm: Perm; hand?: boolean }
export interface Brand { name: string; color: string; logo: string }
export interface Zone { id: string; kind: 'private' | 'near' | 'stage'; x: number; z: number; h: number; cap: number; team?: number; label?: string }
export interface Voice { call?: string; mode: 'global' | 'near'; zones: Zone[]; in: Record<string, string> }
export const IDLE_VOICE: Voice = { mode: 'global', zones: [], in: {} };
export interface ChatMsg { id: string; name: string; text: string; ts: number; dm?: { to: string; toName: string }; team?: boolean }
export interface HackTeam { id: number; name: string; x: number; z: number; members: string[]; sub: { title: string; url: string; by: string; ts: number } | null; points: number; help: number; code: string; note: string }
/** وضع الهاكاثون: لقطة يرسلها الخادم لكل مشارك بحسب صلاحياته */
export interface Hack { on: boolean; maxSize: number; open: boolean; kinds: Record<string, string>; myTeam: number; teams: HackTeam[]; phases: { title: string; mins: number }[]; cur: number; endsAt: number; ann: { text: string; ts: number } | null; poll: { q: string; opts: string[]; open: boolean; counts: number[]; mine: number } | null; criteria: { name: string; w: number }[]; published: boolean; results: { team: number; name: string; judges: number; score: number }[] | null; myScores: Record<number, number[]> | null }
export const IDLE_HACK: Hack = { on: false, maxSize: 6, open: false, kinds: {}, myTeam: 0, teams: [], phases: [], cur: -1, endsAt: 0, ann: null, poll: null, criteria: [], published: false, results: null, myScores: null };
export interface Proj {
  mode: 'idle' | 'pdf' | 'screen' | 'video';
  pdf: { id: string; url: string; name: string; pages: number } | null;
  page: number;
  screenBy: string | null;
  video: { src: string; name: string; playing: boolean; pos: number; at: number } | null;
}
export const IDLE_PROJ: Proj = { mode: 'idle', pdf: null, page: 1, screenBy: null, video: null };
export type Lang = 'ar' | 'en';
export interface SigaState { board: number[]; seats: (string | null)[]; names: string[]; turn: number; status: 'waiting' | 'playing' | 'over'; winner: number; cont: number | null; last: [number, number, number | null] | null; moves: number; round: number }
export interface HsState { phase: 'idle' | 'counting' | 'hunting' | 'over'; joined: string[]; seeker: string | null; found: string[]; t0: number; counting: number; hunting: number; round: number; now: number; result: { seekerWins: boolean; seeker: string; hiders: string[]; found: string[] } | null }
export interface RaceState { phase: 'idle' | 'countdown' | 'racing' | 'over'; joined: string[]; progress: Record<string, number>; finished: { id: string; t: number | null }[]; t0: number; countdown: number; goal: number; round: number; now: number }
export const IDLE_RACE: RaceState = { phase: 'idle', joined: [], progress: {}, finished: [], t0: 0, countdown: 4, goal: 100, round: 0, now: 0 };
export const IDLE_HS: HsState = { phase: 'idle', joined: [], seeker: null, found: [], t0: 0, counting: 15, hunting: 120, round: 0, now: 0, result: null };
export type Gfx = 'min' | 'low' | 'high';
/** gfxUser: المستخدم اختار الجودة بنفسه — عندها لا يغيّرها حارس الأداء ولا الاختيار التلقائي */
export interface Settings { lang: Lang; videoQuality: 'low' | 'med' | 'high'; gfx: Gfx; gfxUser?: boolean; ambient: boolean; volume: number }

/** شاشة لمس (جوال/لوحي): تحدد سقف الدقة وعدد الأضواء */
export const COARSE = matchMedia('(pointer:coarse)').matches;
/** الجودة التلقائية حسب صنف الجهاز */
function autoGfx(): Gfx {
  const n = navigator as Navigator & { deviceMemory?: number };
  if (COARSE) return (n.deviceMemory ?? 8) <= 4 || (n.hardwareConcurrency ?? 8) <= 4 ? 'min' : 'low';
  try { // حاسوب: كرت مدمج/برمجي → متوسطة
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = gl && ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (!gl || /intel|mali|adreno|powervr|swiftshader|llvmpipe|microsoft basic/i.test(name)) return 'low';
  } catch { return 'low'; }
  return 'high';
}

/** حالة لحظية (حركة الآخرين): خارج React لتجنّب إعادة الرسم كل إطار */
export const live = new Map<string, { x: number; z: number; ry: number; mv: number; sit: number }>();
(window as unknown as { __live: unknown }).__live = live;

const loadSettings = (): Settings => {
  const d: Settings = { lang: 'ar', videoQuality: 'med', gfx: 'high', ambient: false, volume: 1 };
  let st = d; try { st = { ...d, ...JSON.parse(localStorage.getItem('iopsy.settings') || '{}') }; } catch { /* */ }
  return st.gfxUser ? st : { ...st, gfx: autoGfx(), gfxUser: false }; // جودة محفوظة بلا اختيار صريح = تخفيض تلقائي قديم، نتجاهلها
};

interface State {
  phase: 'join' | 'play';
  mode: 'user' | 'admin';
  name: string;
  look: Look;
  settings: Settings;
  conn: { status: 'idle' | 'connecting' | 'in' | 'reconnecting'; error?: string };
  myId: string;
  role: Role;
  roomCode: string;
  locked: boolean;
  focus: boolean; // وضع التركيز: الحركة متوقفة والعارض بملء الشاشة
  rec: boolean;   // المدير يسجّل الجلسة
  brand: Brand | null;
  max: number;
  token: string;
  players: Record<string, Remote>;
  chat: ChatMsg[];
  says: Record<string, { text: string; until: number }>;
  perm: Perm;
  gperm: Perm;
  proj: Proj;
  voice: Voice;
  hack: Hack;
  hackSkew: number; // ساعة الخادم − ساعتي (للعدّاد)
  media: { mic: boolean; cam: boolean; screen: boolean; speaking: Record<string, boolean>; micOn: Record<string, boolean>; v: number; error?: string; state: 'off' | 'connecting' | 'on' };
  toast: { text: string; until: number; kind: 'info' | 'warn' } | null;
  games: { siga: SigaState | null; hs: HsState; race: RaceState };
  setMode: (m: 'user' | 'admin') => void;
  setName: (n: string) => void;
  setLook: (p: Partial<Look>) => void;
  setSettings: (p: Partial<Settings>) => void;
  /** تخفيض تلقائي لهذه الجلسة فقط: لا يُحفظ ولا يُعدّ اختيارًا للمستخدم */
  autoGfx: (gfx: Gfx) => void;
  notify: (text: string, kind?: 'info' | 'warn') => void;
}
export const useGame = create<State>((set) => ({
  phase: 'join', mode: 'user', name: '', look: DEFAULT_LOOK, settings: loadSettings(),
  conn: { status: 'idle' }, myId: '', role: 'user', roomCode: '', locked: false, focus: false, rec: false, brand: null, max: 20, token: '', players: {}, chat: [], says: {},
  perm: { mic: true, cam: true, screen: false }, gperm: { mic: true, cam: true, screen: true }, proj: IDLE_PROJ, voice: IDLE_VOICE, hack: IDLE_HACK, hackSkew: 0,
  media: { mic: false, cam: false, screen: false, speaking: {}, micOn: {}, v: 0, state: 'off' },
  toast: null,
  games: { siga: null, hs: IDLE_HS, race: IDLE_RACE },
  setMode: (mode) => set({ mode, conn: { status: 'idle' } }),
  setName: (name) => set({ name }),
  setLook: (p) => set((s) => ({ look: p.g && p.g !== s.look.g ? { ...(p.g === 'f' ? DEFAULT_LOOK_F : DEFAULT_LOOK), ...p, s: s.look.s } : { ...s.look, ...p } })),
  setSettings: (p) => set((s) => { const settings = { ...s.settings, ...p, ...(p.gfx ? { gfxUser: true } : {}) }; try { localStorage.setItem('iopsy.settings', JSON.stringify(settings)); } catch { /* */ } return { settings }; }),
  autoGfx: (gfx) => set((s) => ({ settings: { ...s.settings, gfx } })),
  notify: (text, kind = 'info') => set({ toast: { text, until: Date.now() + 4200, kind } }),
}));

(window as unknown as { __store: unknown }).__store = useGame;
