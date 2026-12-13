import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
// The GitHub Pages copy (chamberneezy.github.io/boats) is a test ground only (owner, 2026-12-13):
// every page it serves says noindex, so search engines find Lacus on lacusapp.ch alone. The
// lacusapp.ch build (BASE_PATH=/, `npm run build:site`) is indexable.
const noindexOnGitHubPages: Plugin = {
  name: 'lacus-noindex-github-pages',
  apply: 'build',
  transformIndexHtml(html) {
    if (process.env.BASE_PATH === '/') return html;
    return html.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="robots" content="noindex" />');
  },
};

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss(), noindexOnGitHubPages],
  // Served from https://chamberneezy.github.io/boats/ (a project page, not a
  // user/org root page), so built asset URLs must be rooted under /boats/.
  // Only applied to the production build — the dev server stays at the root
  // so it can run on a plain http://localhost:8001/ URL.
  // lacusapp.ch (`npm run build:site`, 2026-12-13) builds the same app for the domain's root:
  // BASE_PATH=/ and OUT_DIR=dist-site.
  base: command === 'build' ? (process.env.BASE_PATH ?? '/boats/') : '/',
  build: { outDir: process.env.OUT_DIR ?? 'dist' },
  server: {
    port: 8001,
    strictPort: true,
  },
}))
