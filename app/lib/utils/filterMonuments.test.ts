import MonumentInterface from '@/app/lib/interfaces/Monument';
import filterMonuments from './filterMonuments';

const monument = (overrides: Partial<MonumentInterface>): MonumentInterface => ({
  id: '1',
  name: 'Дом Некрасова',
  lat: 56.32,
  lon: 44.0,
  ...overrides,
});

describe('filterMonuments', () => {
  const monuments = [
    monument({ id: '1', name: 'Дом Некрасова', address: 'ул. Большая Покровская, 1' }),
    monument({ id: '2', name: 'Тестовый собор' }),
    monument({ id: '3', name: 'Усадьба Рукавишниковых', address: 'Верхневолжская наб., 5' }),
  ];

  test('returns empty for short query', () => {
    expect(filterMonuments(monuments, '')).toEqual([]);
    expect(filterMonuments(monuments, 'д')).toEqual([]);
  });

  test('matches by name case-insensitively', () => {
    const result = filterMonuments(monuments, 'НЕКРАСОВА');
    expect(result.map((m) => m.id)).toEqual(['1']);
  });

  test('matches by address', () => {
    const result = filterMonuments(monuments, 'покровская');
    expect(result.map((m) => m.id)).toEqual(['1']);
  });

  test('respects limit', () => {
    const many = Array.from({ length: 20 }, (_, i) => monument({ id: String(i), name: `Собор ${i}` }));
    expect(filterMonuments(many, 'собор')).toHaveLength(8);
    expect(filterMonuments(many, 'собор', 3)).toHaveLength(3);
  });

  test('returns empty when nothing matches', () => {
    expect(filterMonuments(monuments, 'музей')).toEqual([]);
  });
});
