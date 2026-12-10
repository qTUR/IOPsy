import type { ReactNode } from 'react';
import { useT } from '../i18n';
import { useUI } from './uiStore';

// أيقونات SVG مضمّنة (24×24، خط 1.75، currentColor) — بلا خطوط أيقونات ولا إيموجي
const dot = (x: number, y: number, r = 1.1) => <circle cx={x} cy={y} r={r} fill="currentColor" stroke="none" />;
const slash = <path d="M4 4l16 16" />;
const mic = <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>;
const camera = <><rect x="3" y="6" width="12" height="12" rx="2.5" /><path d="M15 10.5l6-3.5v10l-6-3.5" /></>;
const screen = <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>;
const speaker = <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z" />;
const lockBody = <rect x="5" y="10.5" width="14" height="10" rx="2.5" />;
const star = <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z" />;
const hand = <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V11m0-.5V5a1.5 1.5 0 0 1 3 0v6m0 0V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6 7-2.5 0-4-1.200-5.500-3.500L4 14.500a1.500 1.500 0 0 1 2.500-1.600L8 15" />;

const P = {
  mic, 'mic-off': <>{mic}{slash}</>,
  camera, 'camera-off': <>{camera}{slash}</>,
  screen: <>{screen}<path d="M12 13V8M9.5 10.500L12 8l2.500 2.500" /></>, 'screen-off': <>{screen}{slash}</>,
  people: <><circle cx="9" cy="8" r="3.200" /><path d="M3 20c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500M16 5.200a3.200 3.200 0 0 1 0 5.600M18 14.800c1.800.8 3 2.600 3 5.200" /></>,
  chat: <path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H11l-4.500 4v-4A2.500 2.500 0 0 1 4 13.500z" />,
  projector: <path d="M3 4h18M5 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4M12 15v3M8.500 21l3.500-3 3.500 3" />,
  games: <><rect x="4" y="4" width="16" height="16" rx="3.500" />{dot(8.5, 8.5)}{dot(15.5, 8.5)}{dot(12, 12)}{dot(8.5, 15.5)}{dot(15.5, 15.5)}</>,
  shield: <path d="M12 3l7 2.500V11c0 4.500-3 8-7 10-4-2-7-5.500-7-10V5.500z" />,
  'sound-on': <>{speaker}<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11" /></>,
  'sound-off': <>{speaker}<path d="M16 9.500l5 5M21 9.500l-5 5" /></>,
  settings: <><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="17" r="2" /></>,
  lock: <>{lockBody}<path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" /></>,
  unlock: <>{lockBody}<path d="M8 10.500V8a4 4 0 0 1 7.600-1.700" /></>,
  end: <><circle cx="12" cy="12" r="9" /><rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" /></>,
  leave: <path d="M10 4H6.500A1.500 1.500 0 0 0 5 5.500v13A1.500 1.500 0 0 0 6.500 20H10M14 8l4 4-4 4M18 12H9.500" />,
  more: <>{dot(5, 12, 1.6)}{dot(12, 12, 1.6)}{dot(19, 12, 1.6)}</>,
  link: <path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" />,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  send: <path d="M20.500 3.500L3.500 10.500l6.500 3 3 6.500zM10 13.500l4.500-4.500" />,
  star, 'star-on': <g fill="currentColor">{star}</g>,
  kick: <><circle cx="10" cy="8" r="3.200" /><path d="M4 20c0-3.300 2.700-5.500 6-5.500 1.200 0 2.300.3 3.200.8M16 15l5 5M21 15l-5 5" /></>,
  doc: <path d="M7.500 3H14l4 4v12.500a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 6 19.500v-15A1.500 1.500 0 0 1 7.500 3zM14 3v4h4M9.500 12h5M9.500 16h5" />,
  film: <><rect x="3" y="5" width="18" height="14" rx="2.500" /><path d="M10 9.500v5l4.500-2.500z" /></>,
  play: <path d="M8 5.500v13l10.500-6.500z" />,
  pause: <path d="M9 5.500v13M15 5.500v13" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  rewind: <path d="M11.500 7l-6 5 6 5zM19 7l-6 5 6 5z" />,
  forward: <path d="M12.500 7l6 5-6 5zM5 7l6 5-6 5z" />,
  'chev-down': <path d="M6 9.500l6 6 6-6" />,
  'chev-l': <path d="M14.500 6l-6 6 6 6" />,
  'chev-r': <path d="M9.500 6l6 6-6 6" />,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  minus: <path d="M6 12h12" />,
  plus: <path d="M12 6v12M6 12h12" />,
  run: <><circle cx="14.500" cy="4.500" r="1.800" /><path d="M6.500 11l3.500-3 3.500 1 2.500 3.500 3 .5M13.500 9l-2 5 3.500 2.500-1 4.500M11.500 14l-2 3.500-4 .5" /></>,
  sit: <><circle cx="12" cy="5" r="2" /><path d="M12 8.500v5.500M8 11.500l4-1.500 4 1.500M4.500 19.500c2-3 5-5 7.500-5.500 2.500.5 5.500 2.500 7.500 5.500M8 19.500h8" /></>,
  hand: <>{hand}</>,
  wave: <>{hand}<path d="M19.500 3.500a4.500 4.500 0 0 1 1.500 3.500M4.500 6.500a4.500 4.500 0 0 1 1.500-3" /></>,
  clap: <>{hand}<path d="M3 8.500l1.800 1M4.500 4.500l1.500 2M19 3l-.8 2.200" /></>,
  coffee: <path d="M9 21h7l1.500-6c.5-2-1-3.500-2-4.500V8h-6v2.500c-1 1-2.500 2.500-2 4.500zM9.500 8l3-4 3 4M9 10.500L4.500 8l1 4.500M16.500 10.500c3 0 3.500 4 .5 5" />,
  handshake: <path d="M2.500 7.500l4-1.500 5.500 2 5.500-2 4 1.500v7l-3 1M2.500 7.500v7l3 1 5 3.500a2 2 0 0 0 2.500 0l5.500-4.500M9 11.500l3-1.500 4 4" />,
  thumb: <path d="M7 11v9H4.500A1.500 1.500 0 0 1 3 18.500v-6A1.500 1.500 0 0 1 4.500 11zM7 11l3.500-7A2.200 2.200 0 0 1 13 6.500l-.5 3H18a2 2 0 0 1 2 2.400l-1.200 6.400a2 2 0 0 1-2 1.700H7" />,
  key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l8.500-8.500M16 7l2.500 2.500M13.500 9.500l2 2" /></>,
  search: <><circle cx="11" cy="11" r="6" /><path d="M15.500 15.500L20 20" /></>,
  'eye-off': <path d="M3 3l18 18M10.500 6.200A9 9 0 0 1 12 6c5 0 8.500 4 9.500 6a13 13 0 0 1-2.800 3.600M6.200 7.800A13 13 0 0 0 2.500 12c1 2 4.500 6 9.500 6 1.400 0 2.600-.3 3.800-.8M9.800 9.900a3 3 0 0 0 4.300 4.200" />,
  stone: <><ellipse cx="12" cy="13" rx="8" ry="6" /><path d="M8 11.500c1-1.500 3-2.300 5-2" /></>,
  flag: <path d="M6 21V4M6 5c4-2 6 2 11 0v8c-5 2-7-2-11 0" />,
  pen: <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19l-4 1zM14 7l3 3" />,
  trophy: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1.500A2.500 2.500 0 0 0 7.500 10M16 6h3v1.500a2.500 2.500 0 0 1-2.500 2.500M12 13v4M8.500 20h7M9.500 17h5" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof P;

/** flip: تُعكس الأيقونة في RTL (أسهم الاتجاه كالإرسال والخروج) */
export default function Icon({ n, size = 22, flip }: { n: IconName; size?: number; flip?: boolean }) {
  return <svg className={'ic' + (flip ? ' flip' : '')} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{P[n]}</svg>;
}

/** رأس اللوحة الموحّد: أيقونة + عنوان + زر إغلاق */
export function PanelHead({ icon, title }: { icon: IconName; title: ReactNode }) {
  const t = useT(); const setPanel = useUI((s) => s.setPanel);
  return <div className="ph"><b><Icon n={icon} size={20} />{title}</b><button onClick={() => setPanel(null)} aria-label={t('close')} title={t('close')}><Icon n="close" size={20} /></button></div>;
}
