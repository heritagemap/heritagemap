import { ImageResponse } from 'next/og';
import { unstable_cache } from 'next/cache';
import { getMonumentInfo, MonumentNotFoundError } from '@/app/lib/server/upstream';

// nodejs runtime: edge не умеет unstable_cache/абсолютные fetch в либе upstream;
// прежний edge-вариант с относительным fetch всегда падал 500
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const pngBase64 = await renderOgPng(id);
    const bin = new Uint8Array(Buffer.from(pngBase64, 'base64'));
    return new Response(bin.buffer as ArrayBuffer, {
      headers: { 'Content-Type': 'image/png' },
    });
  } catch (err) {
    if (err instanceof MonumentNotFoundError) {
      return new Response('Not Found', { status: 404 });
    }
    return new Response('Service Unavailable', { status: 503 });
  }
}

// #61: revalidate-экспорт у OG-маршрута инертен (нет generateStaticParams, маршрут вне
// prerender-manifest, verified 16.2.7): без CDN-прокси satori рендерился на каждый запрос.
// Кэшируем PNG в base64 per id на сутки (unstable_cache сериализует в JSON: ArrayBuffer
// не переживает); монумент-фетч внутри тоже кэширован, холодный miss один раз в сутки
// на id. s-maxage-заголовок ставит headers() (#58).
const renderOgPng = unstable_cache(
  async (id: string): Promise<string> => {
    const info = await getMonumentInfo(id);
    if (!info?.name) {
      throw new MonumentNotFoundError(id);
    }

    const address = info.address ? `📍 ${info.address}` : '';
    const year = info.year ? `📅 ${info.year}` : '';

    const res = new ImageResponse(
      (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            width: '100%',
            height: '100%',
            backgroundColor: '#6c2c04',
            color: 'white',
            padding: 60,
            fontFamily: 'sans-serif',
          }}
        >
          <div
            style={{
              fontSize: 48,
              fontWeight: 700,
              textAlign: 'center',
              marginBottom: 24,
              lineHeight: 1.2,
            }}
          >
            {info.name}
          </div>
          {address && (
            <div
              style={{
                fontSize: 28,
                opacity: 0.8,
                textAlign: 'center',
                marginBottom: 8,
              }}
            >
              {address}
            </div>
          )}
          {year && (
            <div
              style={{
                fontSize: 24,
                opacity: 0.6,
                textAlign: 'center',
              }}
            >
              {year}
            </div>
          )}
          <div
            style={{
              position: 'absolute',
              bottom: 40,
              right: 60,
              fontSize: 24,
              opacity: 0.4,
            }}
          >
            heritagemap.ru
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      },
    );

    return Buffer.from(await res.arrayBuffer()).toString('base64');
  },
  ['og-image'],
  { revalidate: 86400 },
);

export const size = {
  width: 1200,
  height: 630,
};

export const revalidate = 86400;

export const contentType = 'image/png';

export const alt = 'Объект культурного наследия на HeritageMap';