/**
 * @jest-environment node
 */
jest.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
// Клиентская карта с mapbox в generateMetadata не участвует: отсекаем поддерево
jest.mock('@/app/components/Map', () => ({ __esModule: true, default: () => null }));

import { generateMetadata } from './page';

const XML_WITH_THUMB = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<response version="0.92"><file><name>A.JPG</name>',
  '<urls>',
  '<file>https://upload.wikimedia.org/wikipedia/commons/1/1a/A.JPG?utm_source=commons&amp;utm_campaign=imageinfo</file>',
  '<thumbnail>https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/A.JPG/1280px-A.JPG?utm_source=commons&amp;utm_campaign=imageinfo</thumbnail>',
  '</urls>',
  '<author>&lt;bdi&gt;Автор&lt;/bdi&gt;</author>',
  '</file>',
  '<licenses><license><name>CC-BY-SA-4.0</name></license></licenses>',
  '</response>',
].join('');

const INFO_WITH_IMAGE = {
  name: 'Дом',
  description: '<p>Описание объекта</p>',
  address: 'Адрес 1',
  image: 'A.JPG',
};

function firstImageUrl(images: unknown): string | undefined {
  const first = (images as Array<string | { url?: string }> | undefined)?.[0];
  return typeof first === 'string' ? first : first?.url;
}

// Роут с optional catch-all: og:image только при наличии id в slug (#98)
describe('map page generateMetadata (og:image, #98)', () => {
  const realFetch = global.fetch;
  const fetchMock = jest.fn();

  beforeEach(() => {
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = realFetch;
    fetchMock.mockReset();
  });

  const call = (slug?: string[]) =>
    generateMetadata({ params: Promise.resolve({ lat: '55.75', lon: '37.61', zoom: '12', slug }) });

  test('og:image = рендеримый тимб Commons, а не XML-прокси', async () => {
    fetchMock.mockImplementation((url: RequestInfo | URL) => {
      const u = String(url);
      if (u.includes('/_api/heritage_info')) {
        return Promise.resolve(new Response(JSON.stringify(INFO_WITH_IMAGE), { status: 200 }));
      }
      if (u.includes('commonsapi.php')) {
        return Promise.resolve(new Response(XML_WITH_THUMB, { status: 200 }));
      }
      return Promise.reject(new Error(`unexpected fetch: ${u}`));
    });

    const meta = await call(['7710543000']);
    const og = firstImageUrl(meta.openGraph?.images);

    expect(og).toBe(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/A.JPG/1280px-A.JPG?utm_source=commons&utm_campaign=imageinfo',
    );
    expect(og).not.toContain('/_api/ru_monument_image');
    expect((meta.twitter as { card?: string })?.card).toBe('summary_large_image');
    expect(firstImageUrl(meta.twitter?.images)).toBe(og);
  });

  test('сбой апстрима Commons -> фолбэк /heritagemap.png', async () => {
    fetchMock.mockImplementation((url: RequestInfo | URL) => {
      const u = String(url);
      if (u.includes('/_api/heritage_info')) {
        return Promise.resolve(new Response(JSON.stringify(INFO_WITH_IMAGE), { status: 200 }));
      }
      return Promise.reject(new Error('commons down'));
    });

    const meta = await call(['7710543000']);

    expect(firstImageUrl(meta.openGraph?.images)).toBe('/heritagemap.png');
    expect((meta.twitter as { card?: string })?.card).toBe('summary');
  });

  test('объект без фото -> фолбэк /heritagemap.png', async () => {
    fetchMock.mockImplementation((url: RequestInfo | URL) => {
      const u = String(url);
      if (u.includes('/_api/heritage_info')) {
        return Promise.resolve(new Response(JSON.stringify({ name: 'Без фото' }), { status: 200 }));
      }
      return Promise.reject(new Error('no fetch expected'));
    });

    const meta = await call(['7710543000']);

    expect(firstImageUrl(meta.openGraph?.images)).toBe('/heritagemap.png');
    expect((meta.twitter as { card?: string })?.card).toBe('summary');
  });

  test('без id в slug - метаданные карты без MonumentInfo-фетча', async () => {
    const meta = await call();

    expect(firstImageUrl(meta.openGraph?.images)).toBe('/heritagemap.png');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
