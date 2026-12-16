import { defineConfig } from 'vite';

// GitHub Pages serves the site from /Georges-River-Reads/, so production builds
// and `vite preview` use that base path. `vite` (dev) serves from /.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/Georges-River-Reads/' : '/',
}));
