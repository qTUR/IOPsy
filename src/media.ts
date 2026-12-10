// الصوت والكاميرا ومشاركة الشاشة عبر LiveKit (SFU) — لا يوجد اتصال نظير-لنظير بين المشاركين.
import { hearGain } from './hearing';
import { myPos } from './net';
import type { Room, Track, RemoteTrack, RemoteParticipant, LocalTrackPublication, LocalVideoTrack } from 'livekit-client';
// livekit-client (~0.6 ميغا) تُحمَّل عند دخول الغرفة فقط، لا مع شاشة الدخول
type LKMod = typeof import('livekit-client');
let LK: LKMod | null = null;
const loadLK = async () => (LK ??= await import('livekit-client'));
import { useGame, live } from './store';
import { t } from './i18n';

export const trackRefs = new Map<string, { cam?: Track; screen?: Track; screenAudio?: Track }>();
let room: Room | null = null;
let connecting = false, gen = 0;
const audioEls = new Map<string, HTMLMediaElement[]>();

import { LK_URL } from './config';
const lkUrl = () => LK_URL;
const bump = () => useGame.setState((s) => ({ media: { ...s.media, v: s.media.v + 1 } }));
const setMedia = (p: Partial<ReturnType<typeof useGame.getState>['media']>) => useGame.setState((s) => ({ media: { ...s.media, ...p, v: s.media.v + 1 } }));

const quality = ({ VideoPresets }: LKMod) => ({
  low: { res: VideoPresets.h180.resolution, bitrate: 160_000 },
  med: { res: VideoPresets.h360.resolution, bitrate: 450_000 },
  high: { res: VideoPresets.h720.resolution, bitrate: 1_400_000 },
});

function refresh(p: { identity: string }, tracks: Iterable<{ source: Track.Source; track?: Track | undefined; isMuted?: boolean }>) {
  const ent: { cam?: Track; screen?: Track; screenAudio?: Track } = {};
  let micOn = false; if (!LK) return; const { Track } = LK;
  for (const pub of tracks) {
    if (pub.source === Track.Source.Camera && pub.track && !pub.isMuted) ent.cam = pub.track;
    else if (pub.source === Track.Source.ScreenShare && pub.track) ent.screen = pub.track;
    else if (pub.source === Track.Source.ScreenShareAudio && pub.track) ent.screenAudio = pub.track;
    else if (pub.source === Track.Source.Microphone) micOn = !!pub.track && !pub.isMuted;
  }
  trackRefs.set(p.identity, ent);
  useGame.setState((s) => ({ media: { ...s.media, micOn: { ...s.media.micOn, [p.identity]: micOn }, v: s.media.v + 1 } }));
}
const refreshRemote = (p: RemoteParticipant) => refresh(p, p.trackPublications.values());

export async function connectMedia(token: string) {
  if (room || connecting) return;
  connecting = true; const g = gen;
  setMedia({ state: 'connecting', error: undefined });
  let lk: LKMod;
  try { lk = await loadLK(); } catch (e) { connecting = false; setMedia({ state: 'off', error: (e as Error).message }); return; }
  connecting = false;
  if (room || g !== gen) return; // غادر المستخدم أثناء التحميل
  const { Room, RoomEvent, Track, VideoPresets, ConnectionState } = lk;
  const q = quality(lk)[useGame.getState().settings.videoQuality];
  const r = new Room({
    adaptiveStream: true, dynacast: true,
    videoCaptureDefaults: { resolution: q.res },
    publishDefaults: { simulcast: true, videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360], videoEncoding: { maxBitrate: q.bitrate, maxFramerate: 24 }, screenShareEncoding: { maxBitrate: 1_800_000, maxFramerate: 15 }, dtx: true, red: true },
    audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  room = r;
  r.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, pub, participant) => {
    if (track.kind === Track.Kind.Audio) {
      const el = track.attach() as HTMLMediaElement; el.style.display = 'none'; el.dataset.src = pub.source; el.volume = useGame.getState().settings.volume; document.body.appendChild(el);
      audioEls.set(participant.identity, [...(audioEls.get(participant.identity) || []), el]);
    }
    refreshRemote(participant);
  });
  r.on(RoomEvent.TrackUnsubscribed, (track, _pub, participant) => { track.detach().forEach((e) => e.remove()); refreshRemote(participant); });
  r.on(RoomEvent.TrackMuted, (_pub, p) => { if (p.identity === r.localParticipant.identity) syncLocal(); else refreshRemote(p as RemoteParticipant); });
  r.on(RoomEvent.TrackUnmuted, (_pub, p) => { if (p.identity === r.localParticipant.identity) syncLocal(); else refreshRemote(p as RemoteParticipant); });
  r.on(RoomEvent.TrackPublished, (_pub, p) => refreshRemote(p));
  r.on(RoomEvent.TrackUnpublished, (_pub, p) => refreshRemote(p));
  r.on(RoomEvent.ParticipantDisconnected, (p) => { trackRefs.delete(p.identity); (audioEls.get(p.identity) || []).forEach((e) => e.remove()); audioEls.delete(p.identity); bump(); });
  r.on(RoomEvent.ActiveSpeakersChanged, (sp) => { const m: Record<string, boolean> = {}; for (const s of sp) m[s.identity] = true; useGame.setState((s) => ({ media: { ...s.media, speaking: m } })); });
  r.on(RoomEvent.LocalTrackPublished, syncLocal); r.on(RoomEvent.LocalTrackUnpublished, syncLocal);
  r.on(RoomEvent.Disconnected, () => { if (room === r) { room = null; setMedia({ state: 'off', mic: false, cam: false, screen: false }); } });
  r.on(RoomEvent.ConnectionStateChanged, (st) => { if (st === ConnectionState.Connected) setMedia({ state: 'on' }); });
  r.on(RoomEvent.MediaDevicesError, (e) => useGame.getState().notify(String(e?.message || e), 'warn'));
  try { await r.connect(lkUrl(), token); setMedia({ state: 'on' }); r.remoteParticipants.forEach(refreshRemote); void r.startAudio().catch(() => {}); }
  catch (e) { room = null; setMedia({ state: 'off', error: (e as Error).message }); }
}

function syncLocal() {
  if (!room) return;
  const lp = room.localParticipant;
  refresh(lp, lp.trackPublications.values() as Iterable<LocalTrackPublication>);
  setMedia({ mic: lp.isMicrophoneEnabled, cam: lp.isCameraEnabled, screen: lp.isScreenShareEnabled });
}

export function disconnectMedia() {
  const r = room; room = null; gen++; trackRefs.clear();
  audioEls.forEach((l) => l.forEach((e) => e.remove())); audioEls.clear();
  try { void r?.disconnect(); } catch { /* */ }
  setMedia({ state: 'off', mic: false, cam: false, screen: false, micOn: {}, speaking: {} });
}

async function toggle(what: 'mic' | 'cam' | 'screen', on?: boolean) {
  const S = useGame.getState();
  if (!room) return S.notify(t('media_unavailable'), 'warn');
  if (!S.perm[what] && S.role !== 'owner') return S.notify(t('perm_denied'), 'warn');
  const lp = room.localParticipant;
  const want = on ?? !(what === 'mic' ? lp.isMicrophoneEnabled : what === 'cam' ? lp.isCameraEnabled : lp.isScreenShareEnabled);
  try {
    if (what === 'mic') await lp.setMicrophoneEnabled(want);
    else if (what === 'cam') {
      // الإيقاف يلغي نشر المسار كليًا: كل تشغيل يمرّ بنافذة المعاينة ويُنشر بعد تطبيق الخلفية
      const pub = lp.getTrackPublication(LK!.Track.Source.Camera);
      if (!want && pub?.track) await lp.unpublishTrack(pub.track as LocalVideoTrack, true); else await lp.setCameraEnabled(want);
    }
    else await lp.setScreenShareEnabled(want, want ? { audio: true, resolution: { width: 1920, height: 1080, frameRate: 15 }, contentHint: 'detail', selfBrowserSurface: 'exclude' } : undefined);
  } catch (e) {
    const err = e as Error;
    S.notify(/denied|NotAllowed|Permission/i.test(String(err.name + err.message)) ? t('device_denied') : /NotFound|Requested device/i.test(err.name + err.message) ? t('device_missing') : err.message, 'warn');
  }
  syncLocal();
  if (what === 'screen' && !want) window.dispatchEvent(new CustomEvent('iopsy:screen-ended'));
}
export const toggleMic = (on?: boolean) => toggle('mic', on);
export const toggleCam = (on?: boolean) => toggle('cam', on);
export const toggleScreen = (on?: boolean) => toggle('screen', on);
/** الخادم أمر بإيقاف مصدر: نوقفه محليًا (الخادم نفّذ الكتم فعليًا) */
export async function forceStop(what: 'mic' | 'cam' | 'screen') { if (!room) return; await toggle(what, false); }

export async function listDevices() {
  const out = { mic: [] as MediaDeviceInfo[], cam: [] as MediaDeviceInfo[], spk: [] as MediaDeviceInfo[] };
  try {
    const { Room } = await loadLK();
    out.mic = await Room.getLocalDevices('audioinput', false); out.cam = await Room.getLocalDevices('videoinput', false); out.spk = await Room.getLocalDevices('audiooutput', false);
  } catch { /* */ }
  return out;
}
export async function useDevice(kind: 'audioinput' | 'videoinput' | 'audiooutput', id: string) { try { await room?.switchActiveDevice(kind, id); } catch (e) { useGame.getState().notify((e as Error).message, 'warn'); } }
export function setOutputVolume(v: number) { audioEls.forEach((l) => l.forEach((e) => { e.volume = v; })); }
export const mediaRoom = () => room;

(window as unknown as { __room: unknown }).__room = () => room;

// ===== معاينة الكاميرا وخلفيتها (تمويه/خلفية افتراضية) قبل النشر =====
export type CamBg = 'none' | 'blur' | 'blur2' | 'majlis' | 'desert';
const BG_KEY = 'iopsy.camBg';
export const savedCamBg = (): CamBg => { try { return (localStorage.getItem(BG_KEY) as CamBg) || 'blur'; } catch { return 'blur'; } };
/** صورة خلفية مرسومة محليًا (لا ملفات إضافية) */
function bgImage(kind: 'majlis' | 'desert') {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d')!;
  if (kind === 'desert') {
    const g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, '#f3d9b8'); g.addColorStop(0.55, '#f0b98a'); g.addColorStop(1, '#d99a63'); x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    const dune = (y: number, a: number, col: string) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 720); for (let i = 0; i <= 1280; i += 20) x.lineTo(i, y + Math.sin(i / 210 + a) * 46 + Math.sin(i / 90 + a * 2) * 14); x.lineTo(1280, 720); x.fill(); };
    dune(430, 0.4, '#d9a066'); dune(520, 2.1, '#c98a52'); dune(620, 4.0, '#b87742');
  } else {
    x.fillStyle = '#2a1a12'; x.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 1280; i += 64) { x.fillStyle = i % 128 ? '#33211a' : '#241610'; x.fillRect(i, 0, 64, 720); }
    const band = (y: number, h: number, col: string) => { x.fillStyle = col; x.fillRect(0, y, 1280, h); };
    band(250, 110, '#7a1c1c'); band(250, 8, '#e3b45a'); band(352, 8, '#e3b45a');
    x.fillStyle = '#f3e7cc'; for (let i = 0; i < 1280; i += 56) { x.beginPath(); x.moveTo(i, 340); x.lineTo(i + 28, 272); x.lineTo(i + 56, 340); x.fill(); }
    x.fillStyle = '#1c1512'; for (let i = 0; i < 1280; i += 56) { x.beginPath(); x.moveTo(i + 14, 340); x.lineTo(i + 28, 306); x.lineTo(i + 42, 340); x.fill(); }
    const v = x.createRadialGradient(640, 330, 120, 640, 360, 760); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = v; x.fillRect(0, 0, 1280, 720);
  }
  return c.toDataURL('image/jpeg', 0.85);
}
/** يفتح الكاميرا محليًا للمعاينة فقط (لا شيء يُنشر) */
export async function openCamPreview(): Promise<LocalVideoTrack | null> {
  const S = useGame.getState();
  if (!room) { S.notify(t('media_unavailable'), 'warn'); return null; }
  if (!S.perm.cam && S.role !== 'owner') { S.notify(t('perm_denied'), 'warn'); return null; }
  try { const lk = await loadLK(); return await lk.createLocalVideoTrack({ resolution: quality(lk)[S.settings.videoQuality].res }); }
  catch (e) { const err = e as Error; S.notify(/denied|NotAllowed|Permission/i.test(err.name + err.message) ? t('device_denied') : /NotFound|Requested device/i.test(err.name + err.message) ? t('device_missing') : err.message, 'warn'); return null; }
}
export async function camBgSupported() { try { return (await import('@livekit/track-processors')).supportsBackgroundProcessors(); } catch { return false; } }
/** يطبّق الخلفية المختارة على مسار المعاينة */
export async function applyCamBg(track: LocalVideoTrack, bg: CamBg) {
  if (bg === 'none') { await track.stopProcessor(); return; }
  const tp = await import('@livekit/track-processors');
  await track.setProcessor(bg === 'blur' ? tp.BackgroundBlur(8) : bg === 'blur2' ? tp.BackgroundBlur(24) : tp.VirtualBackground(bgImage(bg)));
}
/** موافق: ينشر مسار المعاينة كما هو (بخلفيته) للجميع */
export async function publishCam(track: LocalVideoTrack, bg: CamBg) {
  const S = useGame.getState();
  try { localStorage.setItem(BG_KEY, bg); } catch { /* */ }
  if (!room || (!S.perm.cam && S.role !== 'owner')) { track.stop(); return; }
  try { await room.localParticipant.publishTrack(track, { source: LK!.Track.Source.Camera }); } catch (e) { track.stop(); S.notify((e as Error).message, 'warn'); }
  syncLocal();
}

// ===== من أسمع: جلسات خاصة + صوت محيطي =====
/** يلغي الاشتراك في ميكروفون من لا يحق لي سماعه (فلا يصلني صوته أصلًا) ويضبط الشدّة بالمسافة */
function applyHearing() {
  const r = room; if (!r || !LK) return;
  const S = useGame.getState(), base = S.settings.volume;
  r.remoteParticipants.forEach((rp) => {
    const them = live.get(rp.identity), g = them ? hearGain(S.voice, S.myId, myPos, rp.identity, them) : 1;
    const pub = rp.getTrackPublication(LK!.Track.Source.Microphone);
    if (pub && pub.isDesired !== g > 0) pub.setSubscribed(g > 0);
    (audioEls.get(rp.identity) || []).forEach((e) => { e.volume = base * (e.dataset.src === 'microphone' ? g : 1); });
  });
}
/** خصوصية مفروضة من خادم الوسائط: وأنا في جلسة خاصة لا يُسمح بالاشتراك في مساراتي إلا لمن معي فيها (عميل معدَّل لا يتجاوزها) */
let permKey = '', permRoom: Room | null = null;
function applyPublishPrivacy() {
  const r = room; if (!r) return; if (r !== permRoom) { permRoom = r; permKey = ''; }
  const S = useGame.getState(), v = S.voice, z = v.in[S.myId];
  const priv = !v.call && v.zones.find((q) => q.id === z)?.kind === 'private';
  const allowed = priv ? Object.keys(v.in).filter((id) => id !== S.myId && v.in[id] === z).sort() : null;
  const key = allowed ? 'p:' + allowed.join(',') : '*'; if (key === permKey) return; permKey = key;
  r.localParticipant.setTrackSubscriptionPermissions(!allowed, (allowed ?? []).map((participantIdentity) => ({ participantIdentity, allowAll: true })));
}
export const localMicTrack = () => (room && LK ? room.localParticipant.getTrackPublication(LK.Track.Source.Microphone)?.track?.mediaStreamTrack ?? null : null);
setInterval(() => { applyHearing(); applyPublishPrivacy(); }, 250);
