// تسجيل الجلسة عند المدير: يلتقط تبويب المتصفح وصوته + ميكروفون المدير، وينزّل ملف webm عند الإيقاف
import { localMicTrack } from './media';

let rec: MediaRecorder | null = null;
export async function startRecording(onStop: () => void): Promise<boolean> {
  if (rec) return true;
  let disp: MediaStream;
  try { disp = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, preferCurrentTab: true } as DisplayMediaStreamOptions); } catch { return false; }
  const ctx = new AudioContext(), dest = ctx.createMediaStreamDestination();
  if (disp.getAudioTracks().length) ctx.createMediaStreamSource(disp).connect(dest);
  // shortcut: ميكروفون المدير يُضم إن كان منشورًا عند بدء التسجيل؛ إن فتحه لأول مرة بعد البدء فلن يُسجَّل صوته
  const mic = localMicTrack(); if (mic) ctx.createMediaStreamSource(new MediaStream([mic])).connect(dest);
  const chunks: Blob[] = [];
  const r = new MediaRecorder(new MediaStream([...disp.getVideoTracks(), ...dest.stream.getAudioTracks()]), { mimeType: 'video/webm' });
  r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  r.onstop = () => {
    disp.getTracks().forEach((t) => t.stop()); void ctx.close(); rec = null;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = `IOPsy-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.webm`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    onStop();
  };
  disp.getVideoTracks()[0].onended = () => r.state !== 'inactive' && r.stop();
  r.start(1000); rec = r; return true;
}
export const stopRecording = () => { if (rec && rec.state !== 'inactive') rec.stop(); };

/** دعوة بموعد: ملف تقويم (.ics) فيه رابط الدخول */
export function inviteIcs(when: Date, link: string, title: string) {
  const f = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//IOPsy//AR', 'BEGIN:VEVENT', `UID:${+when}-${Math.random().toString(36).slice(2)}@iopsy`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(when)}`, `DTEND:${f(new Date(+when + 3600_000))}`, `SUMMARY:${title.replace(/[\r\n,;]/g, ' ')}`, `DESCRIPTION:${link}`, `URL:${link}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
