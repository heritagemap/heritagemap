import { BASE_URL } from '@/app/lib/constants/map';
import { getChunkCount } from '@/app/lib/server/sitemapData';

// force-static (#78): явный opt-in на кэширование GET (build-пререндер; ISR 1d
// задаёт общий с чанками unstable_cache в sitemapData). Ключевое изменение -
// HEAD: по докам Next не-GET методы не кэшируются, раньше HEAD выполнял
// хендлер вживую (unstable_cache 24ч с блокирующими Toolforge-регенерациями),
// и проба kuma 237 биллила ~500 ms вместо floor.
export const dynamic = 'force-static';

// Sitemap index: Next generateSitemaps отдаёт только /monuments/sitemap/[id].xml,
// корневой /sitemap.xml нужен robots.txt и поисковикам (sitemap-протокол)
export async function GET(): Promise<Response> {
  const count = await getChunkCount();
  const entries = Array.from({ length: count }, (_, id) => `  <sitemap><loc>${BASE_URL}/monuments/sitemap/${id}.xml</loc></sitemap>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml' },
  });
}

// HEAD для kuma 237 (#78): 200 без тела без рантайм-генерации; корректность
// XML гарантирована build'ом (CI), чанки SSG того же снапшота. Маршрут
// остаётся реальным публичным путём из robots.txt: проба ловит смерть
// контейнера/приложения/роутинга.
export function HEAD(): Response {
  return new Response(null, {
    status: 200,
    headers: { 'Content-Type': 'application/xml' },
  });
}
