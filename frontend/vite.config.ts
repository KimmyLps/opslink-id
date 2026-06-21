import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const BACKEND = 'http://localhost:4000';

// bypass: ถ้าเป็น browser navigation (Accept: text/html) ให้ serve index.html แทน
const apiOnly = {
  target: BACKEND,
  bypass(req: any) {
    if (req.headers.accept?.includes('text/html')) return '/index.html';
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    proxy: {
      '/auth/google':   BACKEND,
      '/auth/github':   BACKEND,
      '/auth/facebook': BACKEND,
      '/auth/line':     BACKEND,
      '/auth/login':    BACKEND,
      '/auth/register': BACKEND,
      '/auth/refresh':  BACKEND,
      '/auth/logout':   BACKEND,
      '/auth/me':       BACKEND,
      '/auth/verify':   BACKEND,
      '/auth/providers': BACKEND,
      '/auth/link-init': BACKEND,
      '/oauth': { target: BACKEND, bypass: apiOnly.bypass },
      '/admin': apiOnly,
    },
  },
});
