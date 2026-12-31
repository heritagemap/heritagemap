import type { NextConfig } from 'next';
import shortLinks from './app/lib/constants/shortLinks';

const isProd = process.env.NODE_ENV === 'production';

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
      },
      {
        // #41: тимбы Commons мигрировали на thumb.wikimedia.org (utm-параметры в imageinfo)
        protocol: 'https',
        hostname: 'thumb.wikimedia.org',
      },
      {
        protocol: 'https',
        hostname: '*.toolforge.org',
      },
    ],
  },
  async redirects() {
    const linkRedirects = shortLinks.map((link) => ({
      source: link.path,
      destination: link.to,
      permanent: false,
    }));

    return [
      ...linkRedirects,
      {
        source: '/lat/:lat/lon/:lon',
        destination: '/lat/:lat/lon/:lon/zoom/12',
        permanent: false,
      },
    ];
  },
  async rewrites() {
    // #63: клиентские /_api/* обслуживаются route handlers с кэшем (app/internal-api/*):
    // rewrites напрямую биллат латентность Toolforge на каждый вызов
    return [
      {
        source: '/_api/:path*',
        destination: '/internal-api/:path*',
      },
    ];
  },
async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          ...(isProd
            ? [
                {
                  key: 'Content-Security-Policy',
                  value: [
                    "default-src 'self'",
                    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.mapbox.com https://mc.yandex.ru https://www.googletagmanager.com https://www.vercel-insights.com",
                    "style-src 'self' 'unsafe-inline' https://*.mapbox.com",
                    "img-src 'self' data: blob: https://*.mapbox.com https://upload.wikimedia.org https://thumb.wikimedia.org https://mc.yandex.ru",
                    "connect-src 'self' https://*.mapbox.com https://api.mapbox.com https://events.mapbox.com https://*.toolforge.org https://mc.yandex.ru wss://mc.yandex.ru https://www.google-analytics.com",
                    "worker-src blob:",
                    "frame-src 'self' https://api.mapbox.com",
                  ].join('; '),
                },
              ]
            : []),
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=self, payment=()',
          },
        ],
      },
      // #56: crawlers не должны рендерить OG-картинки и sitemap-чанки на каждый запрос.
      // headers() перекрывает зашитый max-age=0 у metadata-маршрутов и дефолт ImageResponse
      // (проверено для 16.2.7, CC из headers() имеет приоритет над значениями маршрутов).
      {
        source: '/:id/opengraph-image',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=86400, stale-while-revalidate=31449600',
          },
        ],
      },
      {
        source: '/monuments/sitemap/:id.xml',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=86400, stale-while-revalidate=31449600',
          },
        ],
      },
      // Публичные ассеты: дефолт max-age=0 заставляет ботов перезабирать иконки/манифест.
      {
        source: '/:path*.(png|svg|ico)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, s-maxage=604800' },
        ],
      },
      {
        source: '/(robots.txt|manifest.json|llms.txt)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, s-maxage=604800' },
        ],
      },
    ];
  },
};

export default nextConfig;
