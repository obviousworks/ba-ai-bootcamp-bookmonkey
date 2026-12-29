import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // training app with known holes: this machine only, never the network
    host: '127.0.0.1',
    port: 5180,
    proxy: {
      '/api': 'http://127.0.0.1:4780',
      '/covers': 'http://127.0.0.1:4780'
    }
  }
});
