import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root,
  base: '/v2/',
  resolve: {
    alias: {
      '@': resolve(root, 'src'),
    },
  },
  build: {
    outDir: resolve(root, '../public/v2'),
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/scheduler/')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/@radix-ui/')) {
            return 'radix-vendor';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'lucide-vendor';
          }
          if (id.includes('node_modules/@codemirror/') || id.includes('node_modules/@lezer/')) {
            return 'codemirror-vendor';
          }
          if (id.includes('node_modules/@xyflow/')) {
            return 'xyflow-vendor';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5178,
    proxy: {
      '/orb-avatar': 'http://127.0.0.1:4173',
      '/api': 'http://127.0.0.1:4173',
      '/preview': 'http://127.0.0.1:4173',
      '/studio': 'http://127.0.0.1:4173',
    },
  },
});
