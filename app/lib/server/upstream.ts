import { unstable_cache } from 'next/cache';
import getLogger from '@/app/lib/logger';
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

// #55: YC тарифицирует vCPU всё время обработки запроса, включая ожидания апстримов.
// Медленные выборки пишутся в warn (виден в Monium UI, дефолтный уровень логов warn),
// чтобы атрибутировать стоимость по путям.
const SLOW_WARN_MS = 500;

async function withSlowWarn<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const log = getLogger('upstream');
  const start = Date.now();
  try {
    return await fn();
  } finally {
    const ms = Date.now() - start;
    if (ms >= SLOW_WARN_MS) {
      log.warn({ label, duration_ms: ms }, 'slow upstream fetch');
    }
  }
}

async function fetchMonumentInfoInner(id: string): Promise<InfoInterface> {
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

async function fetchMonumentInfo(id: string): Promise<InfoInterface> {
  return withSlowWarn(`monument-info:${id}`, () => fetchMonumentInfoInner(id));
}

async function fetchCommonsImageInfoInner(image: string): Promise<CommonsImageInfo> {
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

async function fetchCommonsImageInfo(image: string): Promise<CommonsImageInfo> {
  return withSlowWarn('commons-image-info', () => fetchCommonsImageInfoInner(image));
}

export const getMonumentInfo = unstable_cache(fetchMonumentInfo, ['monument-info'], {
  revalidate: MONUMENT_CACHE_TTL_MS / 1000,
});

export const getCommonsImageInfo = unstable_cache(fetchCommonsImageInfo, ['commons-image'], {
  revalidate: IMAGE_CACHE_TTL_MS / 1000,
});

export interface GalleryPhoto {
  thumb: string;
  full: string;
  title: string;
}

const COMMONS_SEARCH_API = 'https://commons.wikimedia.org/w/api.php';
const GALLERY_LIMIT = 12;
const GALLERY_TIMEOUT_MS = 8000;

async function fetchCommonsGalleryInner(name: string): Promise<GalleryPhoto[]> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    generator: 'search',
    gsrsearch: name,
    gsrnamespace: '6',
    gsrlimit: String(GALLERY_LIMIT),
    prop: 'imageinfo',
    iiprop: 'url',
    iiurlwidth: '640',
  });

  let response: Response;

  try {
    response = await fetch(`${COMMONS_SEARCH_API}?${params}`, {
      headers: { 'User-Agent': 'heritagemap.ru/1.0 (https://heritagemap.ru)' },
      signal: AbortSignal.timeout(GALLERY_TIMEOUT_MS),
    });
  } catch (err) {
    throw new UpstreamUnavailableError(err instanceof Error ? err.message : String(err));
  }

  if (!response.ok) {
    throw new UpstreamUnavailableError(`commons search HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    query?: { pages?: { title: string; imageinfo?: { thumburl?: string; url?: string }[] }[] };
  };

  return (data.query?.pages || [])
    .map((page) => ({
      title: page.title,
      thumb: page.imageinfo?.[0]?.thumburl || '',
      full: page.imageinfo?.[0]?.url || '',
    }))
    .filter((photo) => photo.thumb && photo.full);
}

async function fetchCommonsGallery(name: string): Promise<GalleryPhoto[]> {
  return withSlowWarn(`commons-gallery:${name}`, () => fetchCommonsGalleryInner(name));
}

// Галерея не критична для страницы: ошибки отдаём наверх, кэшируем только удачные снимки
export const getCommonsGallery = unstable_cache(fetchCommonsGallery, ['commons-gallery'], {
  revalidate: IMAGE_CACHE_TTL_MS / 1000,
});
