import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1];
const isUserOrOrgSite = repoName?.endsWith('.github.io');
const base =
  process.env.VITE_BASE_PATH ??
  (process.env.GITHUB_ACTIONS === 'true' && repoName && !isUserOrOrgSite
    ? `/${repoName}/`
    : '/');

function resolveSocialPreviewImageUrl(): string | null {
  const explicitSiteUrl = process.env.VITE_SITE_URL?.trim();
  if (explicitSiteUrl) {
    try {
      const parsed = new URL(explicitSiteUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        const pathPrefix = parsed.pathname && parsed.pathname !== '/'
          ? parsed.pathname.replace(/\/$/, '')
          : base.replace(/\/$/, '');
        return `${parsed.origin}${pathPrefix}/pwa-512x512.png`;
      }
    } catch {
      return null;
    }
  }
  const ghRepo = process.env.GITHUB_REPOSITORY?.trim();
  if (process.env.GITHUB_ACTIONS === 'true' && ghRepo && ghRepo.includes('/')) {
    const [owner, repo] = ghRepo.split('/');
    if (owner && repo) {
      const prefix = repo.endsWith('.github.io') ? '' : `/${repo}`;
      return `https://${owner.toLowerCase()}.github.io${prefix}/pwa-512x512.png`;
    }
  }
  return null;
}

function socialImageMetaPlugin(): Plugin {
  return {
    name: 'inject-absolute-social-image',
    transformIndexHtml() {
      const imageUrl = resolveSocialPreviewImageUrl();
      if (!imageUrl) return [];
      return [
        {
          tag: 'meta',
          attrs: {property: 'og:image', content: imageUrl},
          injectTo: 'head',
        },
        {
          tag: 'meta',
          attrs: {name: 'twitter:image', content: imageUrl},
          injectTo: 'head',
        },
      ];
    },
  };
}

export default defineConfig(() => {
  return {
    base,
    resolve: {
      alias: {
        html2canvas: 'html2canvas-pro',
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      socialImageMetaPlugin(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'THIRD_PARTY_NOTICES.txt',
        ],
        manifest: {
          id: base,
          name: 'E-Sprawozdania — Kreator Sprawozdań Szkolnych',
          short_name: 'Sprawozdania',
          description:
            'Aplikacja Local-First PWA dla nauczycieli i specjalistów szkoły do tworzenia, podglądu i drukowania sprawozdań semestralnych i rocznych offline.',
          theme_color: '#1E3A8A',
          background_color: '#F8FAFC',
          display: 'standalone',
          start_url: base,
          scope: base,
          lang: 'pl',
          icons: [
            {
              src: `${base}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
