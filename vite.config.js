import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function resolveSiteUrl(raw) {
  return typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
}

function buildRobotsTxt(siteUrl) {
  if (!siteUrl) {
    return 'User-agent: *\nAllow: /\n';
  }
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

function buildSitemapXml(siteUrl) {
  if (!siteUrl) return null;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
}

function applySiteUrlToHtml(html, siteUrl) {
  if (siteUrl) {
    return html.replaceAll('__SITE_URL__', siteUrl);
  }
  return html
    .replace(/[ \t]*<link\s+rel="canonical"\s+href="__SITE_URL__\/?"\s*\/>\r?\n?/gi, '')
    .replace(/[ \t]*<meta\s+property="og:url"\s+content="__SITE_URL__\/?"\s*\/>\r?\n?/gi, '')
    .replaceAll('__SITE_URL__/og-image.png', '/og-image.png')
    .replaceAll('__SITE_URL__', '');
}

function siteSeoPlugin(siteUrl) {
  const robotsTxt = buildRobotsTxt(siteUrl);
  const sitemapXml = buildSitemapXml(siteUrl);

  return {
    name: 'rehued-site-seo',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        let out = applySiteUrlToHtml(html, siteUrl);
        if (ctx?.bundle) {
          const preloadFiles = Object.keys(ctx.bundle).filter((file) =>
            /bricolage-grotesque-latin-(700|800)-normal.*\.woff2$/.test(file)
          );
          if (preloadFiles.length > 0) {
            const tags = preloadFiles
              .map(
                (file) =>
                  `    <link rel="preload" as="font" type="font/woff2" crossorigin href="/${file}" />`
              )
              .join('\n');
            out = out.replace('</head>', `${tags}\n  </head>`);
          }
        }
        return out;
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/robots.txt') {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(robotsTxt);
          return;
        }
        if (req.url === '/sitemap.xml' && sitemapXml) {
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          res.end(sitemapXml);
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: robotsTxt,
      });
      if (sitemapXml) {
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: sitemapXml,
        });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const siteUrl = resolveSiteUrl(env.VITE_SITE_URL);

  return {
    test: {
      exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
    },
    plugins: [
      react(),
      tailwindcss(),
      siteSeoPlugin(siteUrl),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [],
        manifest: {
          name: 'Rehued',
          short_name: 'Rehued',
          description:
            'Perceptual color memory across five rounds.',
          theme_color: '#EFEEEA',
          background_color: '#EFEEEA',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          globIgnores: ['**/og-image.png'],
          cleanupOutdatedCaches: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/robots\.txt$/, /^\/sitemap\.xml$/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/firestore\.googleapis\.com\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/.*\.googleapis\.com\/google\.firestore\..*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/identitytoolkit\.googleapis\.com\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/securetoken\.googleapis\.com\/.*/i,
              handler: 'NetworkOnly',
            },
          ],
        },
      }),
    ],
  };
});
