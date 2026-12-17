import type { MetadataRoute } from 'next';
import { getChunkCount, getChunkEntries } from '@/app/lib/server/sitemapData';

export async function generateSitemaps(): Promise<{ id: number }[]> {
  const count = await getChunkCount();
  return Array.from({ length: count }, (_, id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const chunkId = Number(await props.id);
  return getChunkEntries(chunkId);
}
