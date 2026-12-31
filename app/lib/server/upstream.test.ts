/**
 * @jest-environment node
 */
import {
  decodeXmlEntities,
  parseCommonsImageInfo,
  pickGalleryPhoto,
  singlePhotoGallery,
  isTiffTitle,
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
    // author/license рендерятся как HTML: сущности не декодируем
    expect(info.author).toBe('&lt;bdi&gt;Sidney Hall&lt;/bdi&gt;');
    expect(info.license).toBe('CC-PD-Mark');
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
