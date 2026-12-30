import getWikivoyageEditUrl from './getWikivoyageEditUrl';

describe('getWikivoyageEditUrl (#42)', () => {
  test('нормализует protocol-relative source из API карты: https, без oldid, action=edit', () => {
    const url = getWikivoyageEditUrl(
      '//ru.wikivoyage.org/w/index.php?title=Культурное_наследие_России/Адыгея/Майкоп&oldid=760285',
    );

    const parsed = new URL(url!);
    expect(parsed.protocol).toBe('https:');
    expect(parsed.hostname).toBe('ru.wikivoyage.org');
    expect(parsed.searchParams.get('title')).toBe('Культурное_наследие_России/Адыгея/Майкоп');
    expect(parsed.searchParams.get('action')).toBe('edit');
    expect(parsed.searchParams.has('oldid')).toBe(false);
  });

  test('добавляет action=edit к /wiki/-форме (getSource)', () => {
    const url = getWikivoyageEditUrl(
      'https://ru.wikivoyage.org/wiki/Культурное_наследие_России/Адыгея/Майкоп',
    );

    expect(url).toBe(
      'https://ru.wikivoyage.org/wiki/%D0%9A%D1%83%D0%BB%D1%8C%D1%82%D1%83%D1%80%D0%BD%D0%BE%D0%B5_%D0%BD%D0%B0%D1%81%D0%BB%D0%B5%D0%B4%D0%B8%D0%B5_%D0%A0%D0%BE%D1%81%D1%81%D0%B8%D0%B8/%D0%90%D0%B4%D1%8B%D0%B3%D0%B5%D1%8F/%D0%9C%D0%B0%D0%B9%D0%BA%D0%BE%D0%BF?action=edit',
    );
  });

  test('заменяет существующий action на edit', () => {
    const url = getWikivoyageEditUrl('//ru.wikivoyage.org/w/index.php?title=X&action=history');

    expect(url).toContain('action=edit');
    expect(url).not.toContain('history');
  });

  test.each([undefined, '', '   '])('пустой source (%j) → null', (source) => {
    expect(getWikivoyageEditUrl(source)).toBeNull();
  });

  test('мусор вместо URL → null', () => {
    expect(getWikivoyageEditUrl('not a url')).toBeNull();
  });
});
