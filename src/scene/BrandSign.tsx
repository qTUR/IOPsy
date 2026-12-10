import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useGame } from '../store';
import { colliders } from './terrain';

const POS: [number, number] = [8, 12.5];
/** لوحة هوية الجهة المستضيفة عند مدخل المخيم: شعار + اسم بلون الجهة */
export default function BrandSign() {
  const brand = useGame((s) => s.brand);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => { setImg(null); if (!brand?.logo) return; const i = new Image(); i.onload = () => setImg(i); i.src = brand.logo; }, [brand?.logo]);
  useEffect(() => { if (!brand) return; const c = { x: POS[0], z: POS[1], r: 0.5 }; colliders.circles.push(c); return () => { const i = colliders.circles.indexOf(c); if (i >= 0) colliders.circles.splice(i, 1); }; }, [!!brand]); // eslint-disable-line react-hooks/exhaustive-deps
  const tex = useMemo(() => {
    if (!brand) return null;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d')!;
    x.fillStyle = '#1c1410'; x.fillRect(0, 0, 1024, 512); x.strokeStyle = brand.color; x.lineWidth = 22; x.strokeRect(11, 11, 1002, 490);
    let top = 256;
    if (img) { const k = Math.min(520 / img.width, 250 / img.height), w = img.width * k, h = img.height * k; x.drawImage(img, 512 - w / 2, 50 + (250 - h) / 2, w, h); top = 400; }
    x.fillStyle = brand.color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
    let size = img ? 84 : 120; do { x.font = `700 ${size}px "Noto Kufi Arabic", "IBM Plex Sans Arabic", Tahoma, sans-serif`; size -= 6; } while (x.measureText(brand.name).width > 920 && size > 30);
    x.fillText(brand.name, 512, top);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }, [brand, img]);
  useEffect(() => () => tex?.dispose(), [tex]);
  if (!brand || !tex) return null;
  return (
    <group position={[POS[0], 0, POS[1]]} rotation={[0, Math.atan2(-POS[0], 16 - POS[1]), 0]}>
      {[-1.5, 1.5].map((px) => <mesh key={px} position={[px, 1.3, 0]} castShadow><cylinderGeometry args={[0.06, 0.08, 2.6, 10]} /><meshStandardMaterial color="#4a2e1a" roughness={0.9} /></mesh>)}
      <mesh position={[0, 1.85, 0]} castShadow><boxGeometry args={[3.2, 1.6, 0.08]} /><meshStandardMaterial color="#1c1410" roughness={0.9} /></mesh>
      <mesh position={[0, 1.85, 0.045]}><planeGeometry args={[3.1, 1.55]} /><meshStandardMaterial map={tex} roughness={0.8} /></mesh>
    </group>
  );
}
