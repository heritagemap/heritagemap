import { unstable_cache } from 'next/cache';
import type { InfoInterface } from '@/app/lib/interfaces/FullInfo';

const RU_MONUMENTS_API = 'https://ru-monuments.toolforge.org/wikivoyage1.php';
const COMMONS_API = 'https://magnustools.toolforge.org/commonsapi.php';
const UPSTREAM_TIMEOUT_MS = 5000;
const MONUMENT_CACHE_TTL_MS = 86400; // 24h
const IMAGE_CACHE_TTL_MS = 604800; // 7d

export class MonumentNotFoundError extends Error {
  constructor(id: string) {
    super(`Monument not found: ${id}`);
    this.name = 'MonumentNotFoundError';
  }
}

export class UpstreamUnavailableError extends Error {
  constructor(reason: string) {
    super(`Upstream unavailable: ${reason}`);
    this.name = 'UpstreamUnavailableError';
  }
}

export interface CommonsImageInfo {
  imageUrl: string | null;
  author: string | null;
  date: string | null;
  license: string | null;
}

export const EMPTY_IMAGE_INFO: CommonsImageInfo = {
  imageUrl: null,
  author: null,
  date: null,
  license: null,
};

async function fetchMonumentInfo(id: string): Promise<InfoInterface> {
  let response: Response;

  try {
    response = await fetch(`${RU_MONUMENTS_API}?id=${encodeURIComponent(id)}`, {
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    throw new UpstreamUnavailableError(err instanceof Error ? err.message : String(err));
  }

  if (response.status === 404) {
    throw new MonumentNotFoundError(id);
  }
  if (!response.ok) {
    throw new UpstreamUnavailableError(`HTTP ${response.status}`);
  }

  let info: InfoInterface;

  try {
    info = (await response.json()) as InfoInterface;
  } catch (err) {
    throw new UpstreamUnavailableError(`bad JSON: ${err instanceof Error ? err.message : String(err)}`);
  }

  // Upstream отвечает {} (HTTP 200) на неизвестный id
  if (!info || !info.name) {
    throw new MonumentNotFoundError(id);
  }

  return info;
}

async function fetchCommonsImageInfo(image: string): Promise<CommonsImageInfo> {
  let response: Response;

  try {
    response = await fetch(`${COMMONS_API}?image=${encodeURIComponent(image)}`, {
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    throw new UpstreamUnavailableError(err instanceof Error ? err.message : String(err));
  }

  if (!response.ok) {
    throw new UpstreamUnavailableError(`HTTP ${response.status}`);
  }

  const text = await response.text();
  const fileUrlMatch = text.match(/<file[^>]*>([^<]+)<\/file>/);
  const authorMatch = text.match(/<author[^>]*>([^<]+)<\/author>/);
  const dateMatch = text.match(/<date[^>]*>([^<]+)<\/date>/);
  const licenseMatch = text.match(/<license[^>]*>\s*<name>([^<]+)<\/name>/);

  return {
    imageUrl: fileUrlMatch?.[1] || null,
    author: authorMatch?.[1] || null,
    date: dateMatch?.[1] || null,
    license: licenseMatch?.[1] || null,
  };
}

export const getMonumentInfo = unstable_cache(fetchMonumentInfo, ['monument-info'], {
  revalidate: MONUMENT_CACHE_TTL_MS / 1000,
});

export const getCommonsImageInfo = unstable_cache(fetchCommonsImageInfo, ['commons-image'], {
  revalidate: IMAGE_CACHE_TTL_MS / 1000,
});
