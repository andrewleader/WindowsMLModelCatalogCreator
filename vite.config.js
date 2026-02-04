import { defineConfig } from 'vite';

export default defineConfig({
  // Base path for GitHub Pages - update this to match your repo name
  // e.g., '/your-repo-name/' or '/' if using a custom domain
  base: process.env.GITHUB_ACTIONS ? '/WindowsMLModelCatalogCreator/' : '/',
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    sourcemap: true
  },
  optimizeDeps: {
    include: ['monaco-editor']
  },
  server: {
    port: 3000,
    open: true
  }
});
