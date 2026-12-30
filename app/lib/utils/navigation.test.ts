import { buildRouteTarget } from './navigation';

describe('buildRouteTarget', () => {
  test('android -> geo: scheme with lat,lon', () => {
    const target = buildRouteTarget(55.7522, 37.6156, 'Mozilla/5.0 (Linux; Android 14; Pixel 8)');

    expect(target).toBe('geo:55.7522,37.6156?q=55.7522,37.6156');
  });

  test('ios -> maps:// scheme with daddr lat,lon', () => {
    const iphone = buildRouteTarget(55.7522, 37.6156, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');
    const ipad = buildRouteTarget(55.7522, 37.6156, 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)');

    expect(iphone).toBe('maps://?daddr=55.7522,37.6156');
    expect(ipad).toBe('maps://?daddr=55.7522,37.6156');
  });

  test('desktop -> yandex maps web with pt=lon,lat order', () => {
    const target = buildRouteTarget(55.7522, 37.6156, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)');

    expect(target).toBe('https://yandex.ru/maps/?pt=37.6156,55.7522&z=17');
  });

  test('coords with fractional precision kept as-is', () => {
    const target = buildRouteTarget(56.037971, 45.0478428, 'Linux');

    expect(target).toContain('45.0478428');
    expect(target).toContain('56.037971');
  });
});
