/**
 * #34: таргет кнопки «Построить маршрут» по координатам объекта.
 * Android -> geo: (выбор навигации ОС: Яндекс.Карты, 2ГИС, OsmAnd, Maps.me),
 * iOS -> maps:// (Apple Maps), десктоп/остальное -> Яндекс.Карты web в новой вкладке.
 */
export function buildRouteTarget(lat: number, lon: number, userAgent: string): string {
  const coords = `${lat},${lon}`;

  if (/android/i.test(userAgent)) {
    return `geo:${coords}?q=${coords}`;
  }

  if (/iphone|ipad|ipod/i.test(userAgent)) {
    return `maps://?daddr=${coords}`;
  }

  // Yandex Maps: параметр pt ждёт lon,lat (порядок отличается от geo:).
  return `https://yandex.ru/maps/?pt=${lon},${lat}&z=17`;
}

/**
 * Навигация на таргет маршрута: https-ссылки открываются в новой вкладке,
 * кастомные схемы (geo:, maps:) - только навигацией в текущем окне.
 */
export function navigateToRoute(target: string): void {
  if (target.startsWith('https://')) {
    window.open(target, '_blank', 'noopener');
  } else {
    window.location.href = target;
  }
}
