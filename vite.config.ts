import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// On macOS iCloud Desktop, public/assets/products holds 5k+ evicted dataless stubs
// that block Vite's full public copy. On Linux VPS, copyPublicDir stays true so
// Nginx (root /var/www/maison/dist) gets 100% of public/ assets.
const shouldCopyFullPublicDir =
  process.env.VITE_COPY_PUBLIC_DIR === 'true' ||
  (process.env.VITE_COPY_PUBLIC_DIR !== 'false' && process.platform !== 'darwin');

function copyLocalPublicOnDarwin() {
  return {
    name: 'copy-local-public-on-darwin',
    closeBundle() {
      if (shouldCopyFullPublicDir) return;
      const publicDir = path.resolve(__dirname, 'public');
      const distDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(publicDir) || !fs.existsSync(distDir)) return;

      const copyRecursive = (srcDir: string, dstDir: string, relBase = '') => {
        for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
          if (entry.name === '.DS_Store') continue;
          const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
          if (rel === 'assets/products' || rel === 'assets/hero-original.png') continue;

          const srcPath = path.join(srcDir, entry.name);
          const dstPath = path.join(dstDir, entry.name);

          if (entry.isDirectory()) {
            copyRecursive(srcPath, dstPath, rel);
          } else if (entry.isFile()) {
            const st = fs.lstatSync(srcPath);
            // Skip macOS iCloud dataless stubs (size > 0, 0 allocated blocks)
            if (st.size > 0 && st.blocks === 0) continue;
            fs.mkdirSync(dstDir, { recursive: true });
            fs.copyFileSync(srcPath, dstPath);
          }
        }
      };

      copyRecursive(publicDir, distDir);
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      copyLocalPublicOnDarwin(),
      {
        name: 'non-blocking-css',
        transformIndexHtml(html: string) {
          return html.replace(
            /<link rel="stylesheet" crossorigin href="([^"]+)">/g,
            '<link rel="preload" as="style" crossorigin href="$1" onload="this.onload=null;this.rel=\'stylesheet\'"><noscript><link rel="stylesheet" crossorigin href="$1"></noscript>'
          );
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      target: ['es2020', 'safari14'],
      copyPublicDir: shouldCopyFullPublicDir,
      modulePreload: false,
      cssCodeSplit: true,
      assetsInlineLimit: 4096,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('motion')) {
                return 'vendor-motion';
              }
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/react-router/') ||
                id.includes('/react-router-dom/') ||
                id.includes('/scheduler/')
              ) {
                return 'vendor-react';
              }
              return 'vendor-libs';
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
        },
      },
    },
  };
});
