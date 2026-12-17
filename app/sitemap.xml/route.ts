import { BASE_URL } from '@/app/lib/constants/map';
import { getChunkCount } from '@/app/lib/server/sitemapData';

export const revalidate = 86400;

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
