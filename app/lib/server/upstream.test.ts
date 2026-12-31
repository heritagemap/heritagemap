/**
 * @jest-environment node
 */
jest.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
import {
  decodeXmlEntities,
  parseCommonsImageInfo,
  pickGalleryPhoto,
  singlePhotoGallery,
  isTiffTitle,
  getOgImageUrl,
  EMPTY_IMAGE_INFO,
} from './upstream';

describe('decodeXmlEntities', () => {
  test('decodes XML entities in URLs', () => {
    expect(decodeXmlEntities('https://x.org/a?b=1&amp;c=2')).toBe('https://x.org/a?b=1&c=2');
    expect(decodeXmlEntities('a&lt;b&gt;c&quot;d&apos;e')).toBe(`a<b>c"d'e`);
  });
});

describe('parseCommonsImageInfo', () => {
  const xml = [
    '<response version="0.92"><file><name>Foo.tif</name>',
    '<urls>',
    '<file>https://upload.wikimedia.org/wikipedia/commons/8/89/Foo.tif?utm_source=commons&amp;utm_campaign=imageinfo</file>',
    '<thumbnail>https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Foo.tif/lossy-page1-1280px-Foo.tif.jpg?utm_source=commons&amp;utm_campaign=imageinfo</thumbnail>',
    '</urls>',
    '<date>1825</date>',
    '<author>&lt;bdi&gt;Sidney Hall&lt;/bdi&gt;</author>',
    '</file>',
    '<licenses><license><name>CC-PD-Mark</name></license></licenses>',
    '</response>',
  ].join('');

  test('parses original and thumbnail, decodes URL entities', () => {
    const info = parseCommonsImageInfo(xml);

    expect(info.imageUrl).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/8/89/Foo.tif?utm_source=commons&utm_campaign=imageinfo',
    );
    expect(info.thumbUrl).toBe(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Foo.tif/lossy-page1-1280px-Foo.tif.jpg?utm_source=commons&utm_campaign=imageinfo',
    );
    expect(info.date).toBe('1825');
    // author/license - HTML-в-XML: декодируем один раз до dangerouslySetInnerHTML (#89)
    expect(info.author).toBe('<bdi>Sidney Hall</bdi>');
    expect(info.license).toBe('CC-PD-Mark');
  });

  test('двойной эскейп в href: &amp;amp; -> &amp;, HTML остаётся валидным (#89)', () => {
    const xml = [
      '<response><file><urls><file>https://x.org/a.jpg</file></urls></file>',
      '<date>2015-09-12 13:36:25</date>',
      '<author>&lt;a href="https://commons.wikimedia.org/w/index.php?title=User:Kemaluk&amp;amp;action=edit&amp;amp;redlink=1" class="new"&gt;Kemal KOZBAEV&lt;/a&gt;</author>',
      '</response><licenses><license><name>CC-BY-SA-4.0</name></license></licenses>',
    ].join('');

    const info = parseCommonsImageInfo(xml);

    expect(info.author).toBe(
      '<a href="https://commons.wikimedia.org/w/index.php?title=User:Kemaluk&amp;action=edit&amp;redlink=1" class="new">Kemal KOZBAEV</a>',
    );
    expect(info.date).toBe('2015-09-12 13:36:25');
  });

  test('returns nulls without <thumbnail> (upstream без thumbwidth)', () => {
    const info = parseCommonsImageInfo('<response><file><urls><file>https://x.org/a.jpg</file></urls></file></response>');

    expect(info.imageUrl).toBe('https://x.org/a.jpg');
    expect(info.thumbUrl).toBeNull();
  });

  test('empty response -> nulls', () => {
    expect(parseCommonsImageInfo('<response></response>')).toEqual(EMPTY_IMAGE_INFO);
  });
});

describe('isTiffTitle', () => {
  test('detects tif/tiff case-insensitively', () => {
    expect(isTiffTitle('File:Foo.tif')).toBe(true);
    expect(isTiffTitle('File:Foo.TIFF')).toBe(true);
    expect(isTiffTitle('File:Foo.jpg')).toBe(false);
    expect(isTiffTitle('File:Foo.tiffg')).toBe(false);
  });
});

describe('pickGalleryPhoto', () => {
  test('TIF: full -> крупный JPG-тимб (responsiveUrls)', () => {
    const photo = pickGalleryPhoto({
      title: 'File:Foo original.tif',
      imageinfo: [
        {
          url: 'https://upload.wikimedia.org/wikipedia/commons/8/89/Foo_original.tif',
          thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Foo_original.tif/lossy-page1-960px-Foo_original.tif.jpg',
          responsiveUrls: {
            '2': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Foo_original.tif/lossy-page1-1280px-Foo_original.tif.jpg',
          },
        },
      ],
    });

    expect(photo).not.toBeNull();
    expect(photo?.thumb).toContain('lossy-page1-960px-');
    expect(photo?.full).toContain('lossy-page1-1280px-');
  });

  test('TIF без responsiveUrls: full -> thumburl', () => {
    const photo = pickGalleryPhoto({
      title: 'File:Foo.tif',
      imageinfo: [
        {
          url: 'https://upload.wikimedia.org/wikipedia/commons/8/89/Foo.tif',
          thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Foo.tif/lossy-page1-960px-Foo.tif.jpg',
        },
      ],
    });

    expect(photo?.full).toContain('lossy-page1-960px-');
  });

  test('JPG: full = оригинал', () => {
    const photo = pickGalleryPhoto({
      title: 'File:Foo.jpg',
      imageinfo: [
        {
          url: 'https://upload.wikimedia.org/wikipedia/commons/8/89/Foo.jpg',
          thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Foo.jpg/960px-Foo.jpg',
        },
      ],
    });

    expect(photo?.full).toBe('https://upload.wikimedia.org/wikipedia/commons/8/89/Foo.jpg');
  });

  test('без thumburl -> null (отфильтровывается)', () => {
    expect(
      pickGalleryPhoto({ title: 'File:Foo.pdf', imageinfo: [{ url: 'https://x.org/Foo.pdf' }] }),
    ).toBeNull();
  });
});

describe('getOgImageUrl', () => {
  const realFetch = global.fetch;
  const fetchMock = jest.fn();

  beforeEach(() => {
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = realFetch;
    fetchMock.mockReset();
  });

  const xmlWithThumb =
    '<response><file><urls><file>https://upload.wikimedia.org/wikipedia/commons/1/1a/A.JPG</file>'
    + '<thumbnail>https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/A.JPG/1280px-A.JPG</thumbnail>'
    + '</urls></file></response>';

  test('рендеримый тимб из commonsapi (thumbwidth)', async () => {
    fetchMock.mockResolvedValue(new Response(xmlWithThumb, { status: 200 }));

    await expect(getOgImageUrl('A.JPG')).resolves.toBe(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/A.JPG/1280px-A.JPG',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('thumbwidth=1280'),
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  test('без тимба -> оригинал', async () => {
    fetchMock.mockResolvedValue(
      new Response('<response><file><urls><file>https://x.org/a.jpg</file></urls></file></response>', { status: 200 }),
    );

    await expect(getOgImageUrl('a.jpg')).resolves.toBe('https://x.org/a.jpg');
  });

  test('сбой апстрима -> null (метаданные не ломаются)', async () => {
    fetchMock.mockRejectedValue(new Error('commons down'));

    await expect(getOgImageUrl('a.jpg')).resolves.toBeNull();
  });

  test('нет фото -> null без фетча', async () => {
    await expect(getOgImageUrl(undefined)).resolves.toBeNull();
    await expect(getOgImageUrl('')).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('singlePhotoGallery', () => {
  test('TIF: thumb и full = рендеримый тимб', () => {
    const gallery = singlePhotoGallery('Foo.tif', {
      ...EMPTY_IMAGE_INFO,
      imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/8/89/Foo.tif',
      thumbUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Foo.tif/lossy-page1-1280px-Foo.tif.jpg',
    });

    expect(gallery).toHaveLength(1);
    expect(gallery[0].thumb).toContain('lossy-page1-1280px-');
    expect(gallery[0].full).toContain('lossy-page1-1280px-');
    expect(gallery[0].title).toBe('Foo.tif');
  });

  test('JPG: full = оригинал, thumb = тимб', () => {
    const gallery = singlePhotoGallery('Foo.jpg', {
      ...EMPTY_IMAGE_INFO,
      imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/8/89/Foo.jpg',
      thumbUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Foo.jpg/1280px-Foo.jpg',
    });

    expect(gallery[0].thumb).toContain('1280px-');
    expect(gallery[0].full).toBe('https://upload.wikimedia.org/wikipedia/commons/8/89/Foo.jpg');
  });

  test('нет ни тимба, ни оригинала -> пусто', () => {
    expect(singlePhotoGallery('Foo.jpg', EMPTY_IMAGE_INFO)).toEqual([]);
  });
});
