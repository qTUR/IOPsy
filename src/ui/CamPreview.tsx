import { useEffect, useRef, useState } from 'react';
import type { LocalVideoTrack } from 'livekit-client';
import { applyCamBg, camBgSupported, openCamPreview, publishCam, savedCamBg, type CamBg } from '../media';
import { useT } from '../i18n';
import { useUI } from './uiStore';
import Icon from './Icon';

const BGS: CamBg[] = ['none', 'blur', 'blur2', 'majlis', 'desert'];

/** معاينة الكاميرا قبل النشر: المستخدم يختار الخلفية ثم يضغط موافق */
export default function CamPreview() {
  const t = useT();
  const close = () => useUI.getState().setCamPreview(false);
  const vid = useRef<HTMLVideoElement>(null), track = useRef<LocalVideoTrack | null>(null), sent = useRef(false);
  const [bg, setBg] = useState<CamBg>(savedCamBg), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [fx, setFx] = useState(true);

  useEffect(() => {
    let dead = false;
    void (async () => {
      const ok = await camBgSupported(); const tr = await openCamPreview();
      if (dead || !tr) { tr?.stop(); if (!dead) close(); return; }
      track.current = tr; setFx(ok);
      const first: CamBg = ok ? savedCamBg() : 'none'; setBg(first);
      if (first !== 'none') { try { await applyCamBg(tr, first); } catch { setFx(false); setBg('none'); } }
      if (dead) { tr.stop(); return; }
      if (vid.current) tr.attach(vid.current); setReady(true);
    })();
    return () => { dead = true; const tr = track.current; if (tr && !sent.current) { if (vid.current) tr.detach(vid.current); tr.stop(); } };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (b: CamBg) => {
    const tr = track.current; if (!tr || busy || b === bg) return;
    setBusy(true);
    try { await applyCamBg(tr, b); setBg(b); } catch { setFx(false); setBg('none'); try { await tr.stopProcessor(); } catch { /* */ } }
    setBusy(false);
  };
  const ok = async () => { const tr = track.current; if (!tr || busy) return; sent.current = true; if (vid.current) tr.detach(vid.current); close(); await publishCam(tr, bg); };

  return (
    <div className="camprev" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="cp-card" role="dialog" aria-label={t('cam_title')}>
        <div className="cp-h"><b><Icon n="camera" size={18} />{t('cam_title')}</b><button onClick={close} aria-label={t('cam_cancel')}><Icon n="close" size={16} /></button></div>
        <div className="cp-v"><video ref={vid} autoPlay playsInline muted />{(!ready || busy) && <span>{t('cam_loading')}</span>}</div>
        <label>{t('cam_bg')}</label>
        {fx ? <div className="cp-bgs">{BGS.map((b) => <button key={b} className={bg === b ? 'on' : ''} disabled={!ready || busy} onClick={() => void pick(b)}>{t(('cam_' + b) as 'cam_none')}</button>)}</div> : <p className="note sm">{t('cam_unsupported')}</p>}
        <p className="note sm">{t('cam_note')}</p>
        <div className="cp-f"><button className="bigbtn" onClick={close}>{t('cam_cancel')}</button><button className="bigbtn on" disabled={!ready || busy} onClick={() => void ok()}>{t('cam_ok')}</button></div>
      </div>
    </div>
  );
}
