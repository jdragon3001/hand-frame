import { defineConfig } from 'vite';
export default defineConfig({
  server: { port: 5120, strictPort: false, host: '127.0.0.1', watch: { ignored: ['**/footage/**', '**/out/**', '**/research/**', '**/.worktrees/**'] } },
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'], entries: ['index.html', 'lab.html'] },
  build: { target: 'esnext', rollupOptions: { input: ['index.html', 'lab.html'] } },
  worker: { format: 'es' },
  plugins: [],
});
