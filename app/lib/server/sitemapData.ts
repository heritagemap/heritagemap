import { unstable_cache } from 'next/cache';
import type { MetadataRoute } from 'next';
import { BASE_URL } from '@/app/lib/constants/map';
import shortLinks from '@/app/lib/constants/shortLinks';
import getBbox from '@/app/lib/utils/getBbox';

const HERITAGE_API = 'https://heritage.toolforge.org/api/api.php';
const HERITAGE_API_PARAMS = 'action=search&format=json&limit=5000&srcountry=ru&props=id';
const CITY_BBOX_SIZE = 40000;
const FETCH_TIMEOUT_MS = 15000;
// YC Serverless: лимит тела ответа API Gateway 3.5MB (issue #45);
// ~180-200B XML на URL -> 10k URL ~ 2MB с запасом
const CHUNK_SIZE = 10000;

interface MonumentApiResponse {
  monuments?: { id: string }[];
}

async function fetchMonumentIds(lat: number, lon: number, zoom: number): Promise<string[]> {
  const bbox = getBbox({
    latitude: lat,
    longitude: lon,
    zoom,
    width: CITY_BBOX_SIZE,
    height: CITY_BBOX_SIZE,
  });

  const bboxStr = bbox.map((c) => c.toFixed(7)).join(',');
  const url = `${HERITAGE_API}?${HERITAGE_API_PARAMS}&bbox=${bboxStr}`;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });

    if (!response.ok) {
      console.warn(`Sitemap: failed HTTP ${response.status} for ${lat},${lon}`);
      return [];
    }

    const data = (await response.json()) as MonumentApiResponse;
    return (data.monuments || []).map((m) => m.id).filter(Boolean);
  } catch (err) {
    console.warn(`Sitemap: error fetching monuments for ${lat},${lon}: ${err instanceof Error ? err.message : err}`);
    return [];
  }
}

async function fetchAllMonumentIds(): Promise<string[]> {
  const results = await Promise.all(
    shortLinks.map(async (link) => {
      const match = link.to.match(/\/lat\/([^/]+)\/lon\/([^/]+)\/zoom\/([^/]+)/);
      if (!match) return [];

      const lat = parseFloat(match[1]);
      const lon = parseFloat(match[2]);
      const zoom = parseFloat(match[3]);

      return fetchMonumentIds(lat, lon, zoom);
    }),
  );

  // Дедупликация: bbox городов пересекаются, один объект встречается в нескольких выдачах
  return [...new Set(results.flat())];
}

export const getMonumentIds = unstable_cache(fetchAllMonumentIds, ['sitemap-monument-ids'], {
  revalidate: 86400,
});

export async function getChunkCount(): Promise<number> {
  const ids = await getMonumentIds();
  return Math.max(1, Math.ceil(ids.length / CHUNK_SIZE));
}

export async function getChunkEntries(chunkId: number): Promise<MetadataRoute.Sitemap> {
  const ids = await getMonumentIds();
  const start = chunkId * CHUNK_SIZE;
  const chunk = ids.slice(start, start + CHUNK_SIZE);

  const entries: MetadataRoute.Sitemap = [];

  // Статика и города - в первом чанке; lastmod не выдумываем: data-фид не даёт даты изменения
  if (chunkId === 0) {
    entries.push(
      { url: BASE_URL, changeFrequency: 'weekly', priority: 1 },
      { url: `${BASE_URL}/privacy`, changeFrequency: 'monthly', priority: 0.3 },
    );
    for (const link of shortLinks) {
      entries.push({ url: `${BASE_URL}${link.path}`, changeFrequency: 'weekly', priority: 0.8 });
    }
  }

  for (const monumentId of chunk) {
    entries.push({ url: `${BASE_URL}/${monumentId}`, changeFrequency: 'monthly', priority: 0.6 });
  }

  return entries;
}
