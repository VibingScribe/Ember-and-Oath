/**
 * Build settings: checks the game data, adds offline support, and locks the
 * published page down so it can only talk to its own address.
 */
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { checkGameData } from './src/data/checkGameData.ts';

const DATA_FILE = 'content/game-data.json';

/** Stops the build, with a readable list, when game-data.json has a mistake. */
function gameDataCheck(): Plugin {
  return {
    name: 'game-data-check',
    buildStart() {
      const problems = checkGameData(JSON.parse(readFileSync(DATA_FILE, 'utf8')));
      if (problems.length) this.error(`${DATA_FILE} has mistakes:\n- ${problems.join('\n- ')}`);
    },
  };
}

/**
 * Adds a content security policy to the published page. The browser then blocks
 * code from other sites and blocks sending data anywhere else. It is left out of
 * `npm run dev` because the live-reload tool needs inline code.
 */
function lockDownPage(): Plugin {
  const policy = [
    "default-src 'self'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'lock-down-page',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

export default defineConfig({
  // GitHub Pages serves the app from a folder named after the repository.
  base: '/Ember-and-Oath/',
  plugins: [
    gameDataCheck(),
    lockDownPage(),
    react(),
    VitePWA({
      // A new version downloads in the background and appears at the next opening.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      workbox: { globPatterns: ['**/*.{html,js,css,png,svg}'] },
      manifest: {
        name: 'Ember & Oath',
        short_name: 'Ember & Oath',
        description: 'Real training relights a ruined camp.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#12142b',
        theme_color: '#12142b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
