import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: { port: 5180, host: true, proxy: { '/ws': { target: 'ws://localhost:3002', ws: true }, '/lk': { target: 'http://localhost:3002', ws: true }, '/api': { target: 'http://localhost:3002' } } },
  build: {
    chunkSizeWarningLimit: 1400,
    // المكتبات الثابتة (three / react / r3f) في حزمة واحدة: تعديل كود التطبيق لا يُبطل تخزينها عند المستخدم.
    // livekit و postprocessing و pdf.js مستثناة لأنها تُحمَّل عند الحاجة فقط (استيراد ديناميكي).
    rolldownOptions: { output: { codeSplitting: { groups: [
      { name: 'vendor', test: /node_modules[\\/](?!livekit-client|postprocessing|n8ao|pdfjs-dist|@react-three[\\/]postprocessing)/ },
    ] } } },
  },
});
