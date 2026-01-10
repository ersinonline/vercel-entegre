import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8787', // Eğer local proxy sunucusu 8787'de çalışıyorsa
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''), // /api/proxy -> /proxy
      },
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
