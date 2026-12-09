import { EffectComposer, Bloom, Vignette, N8AO, ToneMapping, HueSaturation, BrightnessContrast, SMAA } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

/** مؤثرات الجودة العالية فقط (تُحمَّل كحزمة منفصلة): ظلال تلامس + توهّج + تنعيم حواف */
export default function PostFx() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO aoRadius={1.6} distanceFalloff={1.2} intensity={2.6} quality="performance" halfRes />
      <Bloom intensity={0.7} luminanceThreshold={0.9} luminanceSmoothing={0.25} mipmapBlur radius={0.7} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <HueSaturation saturation={0.04} />
      <BrightnessContrast contrast={0.08} />
      <Vignette eskil={false} offset={0.22} darkness={0.5} />
      <SMAA />
    </EffectComposer>
  );
}
