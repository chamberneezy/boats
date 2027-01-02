import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { consentHeadScript } from './src/analytics/headScript.ts'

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

// Analytics (GA4 through Google Tag Manager, src/analytics/): dormant until VITE_GTM_ID is set, and
// even then only in the lacusapp.ch build (BASE_PATH=/) and `npm run dev`; the GitHub Pages copy
// never gets a tag. Switched on, the consent script goes first into <head> (src/analytics/headScript.ts)
// and `__LACUS_ANALYTICS__` turns on the app's dataLayer code; switched off, the site is byte for
// byte the same as without analytics, apart from code that never runs.
function analyticsHead(gtmId: string | null, env: Record<string, string>): Plugin {
  return {
    name: 'lacus-analytics-head',
    transformIndexHtml(html) {
      if (!gtmId) return html;
      const script = consentHeadScript(gtmId, { auth: env.VITE_GTM_AUTH, preview: env.VITE_GTM_PREVIEW });
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    ${script}`);
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const gtmId = env.VITE_GTM_ID?.trim() || null;
  const analytics = Boolean(gtmId) && (command === 'serve' || process.env.BASE_PATH === '/');
  return {
  plugins: [react(), tailwindcss(), noindexOnGitHubPages, analyticsHead(analytics ? gtmId : null, env)],
  define: { __LACUS_ANALYTICS__: JSON.stringify(analytics) },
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
  }
})
